"""Plant disease & pest detection.

Stage 1 (optional, local): a Vision Transformer fine-tuned on crop leaves predicts the disease.
Stage 2 (Gemini vision): looks at the leaf and pest photos, uses the ViT prediction as a hint,
and returns structured JSON validated by Pydantic.
Either stage alone is enough to answer; both together give accuracy + explanation.
"""
from __future__ import annotations

import base64
import binascii
import io
import logging
import threading
from functools import lru_cache

from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from ..config import language_instruction, settings
from ..llm import ServiceUnavailableError, chat_model

log = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Image helpers
# ---------------------------------------------------------------------------
def decode_image(data: str, label: str) -> Image.Image:
    """Accept raw base64 or a data URL; validate size and that it is a real image."""
    if "," in data and data.lstrip().startswith("data:"):
        data = data.split(",", 1)[1]
    try:
        raw = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError(f"The {label} image is not valid base64.") from exc
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise ValueError(f"The {label} image is larger than {settings.max_upload_mb:g} MB.")
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError(f"The {label} file is not a supported image.") from exc
    return img.convert("RGB")


def to_jpeg_b64(img: Image.Image, max_side: int = 1024) -> str:
    """Downscale (saves tokens/bandwidth) and re-encode as JPEG base64 for Gemini."""
    img = img.copy()
    img.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=88)
    return base64.b64encode(buf.getvalue()).decode("ascii")


# ---------------------------------------------------------------------------
# Stage 1: Vision Transformer
# ---------------------------------------------------------------------------
class Prediction(BaseModel):
    label: str
    crop: str
    condition: str
    confidence: float = Field(ge=0, le=1)


def pretty_label(label: str) -> tuple[str, str]:
    """'Corn___Common_Rust' -> ('Corn', 'Common Rust')."""
    crop, _, condition = label.partition("___")
    clean = lambda s: " ".join(s.replace("_", " ").split())  # noqa: E731
    return clean(crop), clean(condition or crop)


_vit_lock = threading.Lock()


@lru_cache(maxsize=1)
def _load_vit():
    """Load once and reuse (loading per request would take seconds)."""
    from transformers import ViTForImageClassification, ViTImageProcessor

    processor = ViTImageProcessor.from_pretrained(settings.vit_model)
    model = ViTForImageClassification.from_pretrained(settings.vit_model)
    model.eval()
    return processor, model


# The model only knows these crops (13 classes incl. "Invalid" and *_Healthy).
VIT_CROPS = ("Corn", "Potato", "Rice", "Wheat")


def is_confident(pred: Prediction) -> bool:
    """A classifier always picks *some* class, even for an apple leaf or an insect photo.
    Below the threshold (or for the 'Invalid' class) we treat the answer as unknown."""
    return pred.label != "Invalid" and pred.confidence >= settings.vit_min_confidence


def vit_available() -> bool:
    if not settings.enable_vit:
        return False
    try:
        import torch  # noqa: F401
        import transformers  # noqa: F401
    except ImportError:
        return False
    return True


def classify_leaf(img: Image.Image, top_k: int = 3) -> list[Prediction]:
    import torch

    with _vit_lock:
        processor, model = _load_vit()
        inputs = processor(images=img, return_tensors="pt")
        with torch.no_grad():
            logits = model(**inputs).logits
    probs = logits.softmax(-1)[0]
    values, indices = probs.topk(min(top_k, probs.shape[-1]))
    out = []
    for p, i in zip(values.tolist(), indices.tolist()):
        label = model.config.id2label[i]
        crop, condition = pretty_label(label)
        out.append(Prediction(label=label, crop=crop, condition=condition, confidence=round(p, 4)))
    return out


# ---------------------------------------------------------------------------
# Stage 2: Gemini structured analysis
# ---------------------------------------------------------------------------
class GeminiReport(BaseModel):
    """Schema Gemini must fill; validated by Pydantic."""

    disease: str = Field(description="Name of the plant disease, or 'Healthy', or '' if no plant image")
    disease_analysis: list[str] = Field(description="2-3 short points: symptoms seen and treatment")
    pest_detected: str = Field(description="Common name of the pest, or 'No pest' , or '' if no pest image")
    pest_analysis: list[str] = Field(description="2-3 short points: damage caused and control measures")


class DiseaseRequest(BaseModel):
    plant_image_base64: str = ""
    pest_image_base64: str = ""
    language: str = "en"


class DiseaseResponse(BaseModel):
    disease: str
    disease_analysis: list[str]
    pest_detected: str
    pest_analysis: list[str]
    model_predictions: list[Prediction]
    source: str = Field(description="vit+gemini | gemini | vit")


def _gemini_report(plant: Image.Image | None, pest: Image.Image | None,
                   predictions: list[Prediction], language: str) -> GeminiReport:
    hint = ""
    if predictions:
        best = predictions[0]
        if is_confident(best):
            hint = (
                f"A leaf-disease classifier (trained only on {', '.join(VIT_CROPS)}) predicted "
                f"'{best.crop} - {best.condition}' with {best.confidence:.0%} confidence. "
                "Verify it visually; correct it if the image disagrees."
            )
        else:
            hint = (
                f"A leaf-disease classifier (trained only on {', '.join(VIT_CROPS)}) was NOT confident "
                f"(best guess '{best.label}', {best.confidence:.0%}). Ignore it and rely on the image; "
                "the plant may be a different crop."
            )
    text = "\n".join(filter(None, [
        "You are a plant pathologist and entomologist helping an Indian farmer.",
        "Image 1 is the plant/leaf photo." if plant else "No plant photo was given: set disease to '' and disease_analysis to [].",
        ("Image 2 is the pest photo." if plant else "Image 1 is the pest photo.") if pest
        else "No pest photo was given: set pest_detected to '' and pest_analysis to [].",
        hint,
        "Give 2-3 short, practical points (max 20 words each). Prefer low-cost and organic options first, "
        "and mention safe pesticide use (dose as per label, protective gear) when chemicals are needed.",
        language_instruction(language),
        "Keep disease and pest names in English with the local name in brackets if you know it.",
    ]))
    content: list[dict] = [{"type": "text", "text": text}]
    for img in (plant, pest):
        if img is not None:
            content.append({"type": "image_url", "image_url": f"data:image/jpeg;base64,{to_jpeg_b64(img)}"})

    from langchain_core.messages import HumanMessage

    structured = chat_model(0.1).with_structured_output(GeminiReport)
    return structured.invoke([HumanMessage(content=content)])


def _vit_only_report(predictions: list[Prediction]) -> GeminiReport:
    best = predictions[0]
    if not is_confident(best):
        return GeminiReport(
            disease="Uncertain",
            disease_analysis=[
                f"The offline model recognises only {', '.join(VIT_CROPS)} leaves and is not confident about this photo "
                f"(best guess {best.crop} - {best.condition}, {best.confidence:.0%}).",
                "Take a close, well-lit photo of one affected leaf, or ask your nearest KVK.",
            ],
            pest_detected="",
            pest_analysis=[],
        )
    healthy = "healthy" in best.condition.lower()
    return GeminiReport(
        disease=f"{best.crop} - {best.condition}",
        disease_analysis=[
            f"Model confidence: {best.confidence:.0%}.",
            "Leaf looks healthy; keep monitoring weekly." if healthy
            else "Remove badly infected leaves and consult your local KVK for the right fungicide/pesticide.",
        ],
        pest_detected="",
        pest_analysis=[],
    )


def analyze(req: DiseaseRequest) -> DiseaseResponse:
    if not req.plant_image_base64 and not req.pest_image_base64:
        raise ValueError("Please upload at least one image (plant or pest).")
    plant = decode_image(req.plant_image_base64, "plant") if req.plant_image_base64 else None
    pest = decode_image(req.pest_image_base64, "pest") if req.pest_image_base64 else None

    predictions: list[Prediction] = []
    if plant is not None and vit_available():
        try:
            predictions = classify_leaf(plant)
        except Exception:
            log.exception("ViT classification failed; continuing with Gemini only")

    if settings.llm_enabled:
        report = _gemini_report(plant, pest, predictions, req.language)
        source = "vit+gemini" if predictions else "gemini"
    elif predictions:
        report = _vit_only_report(predictions)
        source = "vit"
        if pest is not None:
            report.pest_detected = "Not analysed"
            report.pest_analysis = ["Pest identification needs Gemini: set GOOGLE_API_KEY on the server."]
    else:
        raise ServiceUnavailableError(
            "No AI model is available. Set GOOGLE_API_KEY and/or install requirements-ml.txt for the ViT model."
        )

    return DiseaseResponse(**report.model_dump(), model_predictions=predictions, source=source)
