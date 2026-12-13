"""Fertilizer recommendation: "math decides, the LLM explains".

1. A deterministic solver turns crop needs + soil test values into kg of DAP, Urea and MOP.
2. Similar real cases are retrieved from Fertilizer_recommendation.csv
   (ChromaDB + Gemini embeddings when a key is set, otherwise local nearest-neighbour).
3. Gemini (optional) writes a short farmer-friendly advisory, told never to change the numbers.
"""
from __future__ import annotations

import csv
import logging
import math
from collections import Counter
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel, Field

from ..config import language_instruction, settings
from ..llm import chat_model, embeddings, text_of

log = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Agronomy constants
# ---------------------------------------------------------------------------
# Indicative crop requirement in kg/ha (N, P, K), same convention as the original
# prototype (wheat/maize values kept). Replace with your state's Soil Health Card
# recommendations for production use.
CROP_NUTRIENT_REQ: dict[str, dict[str, float]] = {
    "wheat": {"N": 120.0, "P": 40.0, "K": 30.0},
    "maize": {"N": 150.0, "P": 50.0, "K": 40.0},
    "paddy": {"N": 120.0, "P": 40.0, "K": 35.0},
    "barley": {"N": 60.0, "P": 25.0, "K": 20.0},
    "cotton": {"N": 120.0, "P": 40.0, "K": 40.0},
    "sugarcane": {"N": 250.0, "P": 60.0, "K": 80.0},
    "millets": {"N": 80.0, "P": 30.0, "K": 25.0},
    "pulses": {"N": 25.0, "P": 40.0, "K": 20.0},
    "ground nuts": {"N": 25.0, "P": 35.0, "K": 30.0},
    "oil seeds": {"N": 80.0, "P": 30.0, "K": 25.0},
    "tobacco": {"N": 100.0, "P": 40.0, "K": 60.0},
}

CROP_ALIASES = {
    "rice": "paddy",
    "dhan": "paddy",
    "corn": "maize",
    "makka": "maize",
    "gehun": "wheat",
    "jau": "barley",
    "groundnut": "ground nuts",
    "groundnuts": "ground nuts",
    "peanut": "ground nuts",
    "mungfali": "ground nuts",
    "mustard": "oil seeds",
    "oilseeds": "oil seeds",
    "sarson": "oil seeds",
    "soybean": "oil seeds",
    "gram": "pulses",
    "chickpea": "pulses",
    "chana": "pulses",
    "arhar": "pulses",
    "moong": "pulses",
    "lentil": "pulses",
    "dal": "pulses",
    "bajra": "millets",
    "jowar": "millets",
    "ragi": "millets",
    "millet": "millets",
    "sugar cane": "sugarcane",
    "ganna": "sugarcane",
}

# Fraction of applied nutrient the crop actually takes up (rest is lost).
RECOVERY_EFFICIENCY = {"N": 0.5, "P": 0.75, "K": 0.7}

UREA_N = 0.46  # Urea: 46% N
DAP_P2O5 = 0.46  # DAP: 46% P2O5 ...
DAP_N = 0.18  # ... and 18% N
MOP_K2O = 0.60  # Muriate of Potash: 60% K2O
P_PER_P2O5 = 0.4364  # 1 kg P2O5 contains 0.4364 kg P
K_PER_K2O = 0.8301  # 1 kg K2O contains 0.8301 kg K

SoilType = Literal["black", "clayey", "loamy", "red", "sandy"]


def normalize_crop(name: str) -> str:
    key = " ".join(name.strip().lower().split())
    key = CROP_ALIASES.get(key, key)
    if key not in CROP_NUTRIENT_REQ:
        supported = ", ".join(sorted(CROP_NUTRIENT_REQ))
        raise ValueError(f"Crop '{name}' is not supported yet. Supported crops: {supported}.")
    return key


def supported_crops() -> list[str]:
    return sorted(CROP_NUTRIENT_REQ)


# ---------------------------------------------------------------------------
# 1) Deterministic solver
# ---------------------------------------------------------------------------
class NutrientPlan(BaseModel):
    dap_kg: float
    urea_kg: float
    mop_kg: float
    n_need_kg: float = Field(description="Elemental N to apply after efficiency losses")
    p_need_kg: float
    k_need_kg: float


def compute_fertilizer(crop: str, area_ha: float, soil_n: float, soil_p: float, soil_k: float):
    """Return (per_hectare, total, deficiency) for the given field."""
    if area_ha <= 0:
        raise ValueError("Field area must be greater than 0 hectares.")
    req = CROP_NUTRIENT_REQ[normalize_crop(crop)]

    deficiency = {
        "N": max(0.0, req["N"] - soil_n),
        "P": max(0.0, req["P"] - soil_p),
        "K": max(0.0, req["K"] - soil_k),
    }
    need = {k: deficiency[k] / RECOVERY_EFFICIENCY[k] for k in deficiency}

    # Phosphorus first, from DAP (the only P source). DAP also brings nitrogen.
    p2o5 = need["P"] / P_PER_P2O5
    dap = p2o5 / DAP_P2O5
    n_from_dap = dap * DAP_N
    # Remaining nitrogen from Urea, so N from DAP is not double-counted.
    urea = max(0.0, need["N"] - n_from_dap) / UREA_N
    # Potassium from MOP.
    k2o = need["K"] / K_PER_K2O
    mop = k2o / MOP_K2O

    exact = {
        "dap_kg": dap,
        "urea_kg": urea,
        "mop_kg": mop,
        "n_need_kg": need["N"],
        "p_need_kg": need["P"],
        "k_need_kg": need["K"],
    }
    # Round only at the end, so the field total is not built from rounded per-ha values.
    per_ha = NutrientPlan(**{k: round(v, 1) for k, v in exact.items()})
    total = NutrientPlan(**{k: round(v * area_ha, 1) for k, v in exact.items()})
    return per_ha, total, {k: round(v, 1) for k, v in deficiency.items()}


def nutrient_status(soil: float, required: float) -> Literal["low", "medium", "adequate"]:
    if soil >= required:
        return "adequate"
    return "medium" if soil >= 0.5 * required else "low"


class PhStatus(BaseModel):
    category: Literal["strongly_acidic", "acidic", "optimal", "alkaline", "strongly_alkaline"]
    advice: str


def ph_status(ph: float) -> PhStatus:
    if ph < 5.5:
        return PhStatus(category="strongly_acidic", advice="Apply agricultural lime as per soil test; acidic soil locks up phosphorus.")
    if ph < 6.5:
        return PhStatus(category="acidic", advice="Slightly acidic: add well-rotted farmyard manure; lime only if pH keeps falling.")
    if ph <= 7.5:
        return PhStatus(category="optimal", advice="pH is in the ideal range for most crops.")
    if ph <= 8.5:
        return PhStatus(category="alkaline", advice="Slightly alkaline: add organic matter and use gypsum if the soil is sodic.")
    return PhStatus(category="strongly_alkaline", advice="Strongly alkaline/sodic soil: gypsum reclamation is recommended; consult your KVK.")


class ScheduleStep(BaseModel):
    stage: Literal["basal", "first_top_dressing", "second_top_dressing"]
    fertilizer: Literal["DAP", "Urea", "MOP"]
    amount_kg: float


def application_schedule(total: NutrientPlan) -> list[ScheduleStep]:
    """Standard split: all P and K at sowing; urea 50% basal, 25% + 25% top dressing."""
    steps: list[ScheduleStep] = []
    if total.dap_kg > 0:
        steps.append(ScheduleStep(stage="basal", fertilizer="DAP", amount_kg=total.dap_kg))
    if total.mop_kg > 0:
        steps.append(ScheduleStep(stage="basal", fertilizer="MOP", amount_kg=total.mop_kg))
    if total.urea_kg > 0:
        half, quarter = round(total.urea_kg * 0.5, 1), round(total.urea_kg * 0.25, 1)
        steps.append(ScheduleStep(stage="basal", fertilizer="Urea", amount_kg=half))
        steps.append(ScheduleStep(stage="first_top_dressing", fertilizer="Urea", amount_kg=quarter))
        steps.append(ScheduleStep(stage="second_top_dressing", fertilizer="Urea", amount_kg=round(total.urea_kg - half - quarter, 1)))
    return steps


# ---------------------------------------------------------------------------
# 2) Retrieval of similar cases from the dataset
# ---------------------------------------------------------------------------
class SimilarCase(BaseModel):
    crop: str
    soil_type: str
    temperature: float
    humidity: float
    moisture: float
    nitrogen: float
    phosphorus: float
    potassium: float
    fertilizer: str


@lru_cache(maxsize=1)
def load_cases() -> tuple[SimilarCase, ...]:
    rows: list[SimilarCase] = []
    with open(settings.fertilizer_csv, newline="", encoding="utf-8") as fh:
        for raw in csv.DictReader(fh):
            r = {k.strip(): (v or "").strip() for k, v in raw.items()}
            rows.append(
                SimilarCase(
                    crop=r["Crop Type"],
                    soil_type=r["Soil Type"],
                    temperature=float(r["Temparature"]),  # (sic) column name in the dataset
                    humidity=float(r["Humidity"]),
                    moisture=float(r["Moisture"]),
                    nitrogen=float(r["Nitrogen"]),
                    phosphorus=float(r["Phosphorous"]),
                    potassium=float(r["Potassium"]),
                    fertilizer=r["Fertilizer Name"],
                )
            )
    return tuple(rows)


def case_to_text(c: SimilarCase) -> str:
    return (
        f"crop: {c.crop} | soil: {c.soil_type} | temperature: {c.temperature} | humidity: {c.humidity} | "
        f"moisture: {c.moisture} | N: {c.nitrogen} | P: {c.phosphorus} | K: {c.potassium} | fertilizer: {c.fertilizer}"
    )


def nearest_cases(crop: str, soil_type: str, temp: float, humidity: float, moisture: float,
                  n: float, p: float, k: float, top_k: int = 3) -> list[SimilarCase]:
    """Local k-NN: scaled Euclidean distance, with penalties for a different crop / soil."""
    cases = load_cases()
    features = ("temperature", "humidity", "moisture", "nitrogen", "phosphorus", "potassium")
    query = dict(zip(features, (temp, humidity, moisture, n, p, k)))
    spans = {
        f: (max(getattr(c, f) for c in cases) - min(getattr(c, f) for c in cases)) or 1.0
        for f in features
    }

    def distance(c: SimilarCase) -> float:
        d = math.sqrt(sum(((getattr(c, f) - query[f]) / spans[f]) ** 2 for f in features))
        if c.crop.lower() != crop:
            d += 1.0
        if c.soil_type.lower() != soil_type.lower():
            d += 0.5
        return d

    return sorted(cases, key=distance)[:top_k]


@lru_cache(maxsize=1)
def _vector_store():
    """Build (once) or load the Chroma index of the dataset, embedded with Gemini."""
    from langchain_chroma import Chroma
    from langchain_core.documents import Document

    store = Chroma(
        collection_name="fertilizer_cases",
        embedding_function=embeddings(),
        persist_directory=str(settings.chroma_dir),
    )
    if not store.get(limit=1)["ids"]:  # empty -> index the CSV once
        docs = [
            Document(page_content=case_to_text(c), metadata={"row": i})
            for i, c in enumerate(load_cases())
        ]
        store.add_documents(docs, ids=[str(i) for i in range(len(docs))])
        log.info("Indexed %d fertilizer cases into Chroma", len(docs))
    return store


def retrieve_cases(crop: str, soil_type: str, temp: float, humidity: float, moisture: float,
                   n: float, p: float, k: float, top_k: int = 3) -> tuple[list[SimilarCase], str]:
    """Semantic search with Chroma when Gemini is configured, else local nearest neighbours."""
    if settings.llm_enabled and settings.enable_rag:
        try:
            query = (
                f"crop: {crop} | soil: {soil_type} | temperature: {temp} | humidity: {humidity} | "
                f"moisture: {moisture} | N: {n} | P: {p} | K: {k}"
            )
            hits = _vector_store().similarity_search(query, k=top_k)
            cases = load_cases()
            return [cases[h.metadata["row"]] for h in hits], "vector"
        except Exception:  # network/quota issues should never break the calculator
            log.exception("Vector retrieval failed; falling back to local nearest neighbours")
    return nearest_cases(crop, soil_type, temp, humidity, moisture, n, p, k, top_k), "nearest_neighbour"


# ---------------------------------------------------------------------------
# 3) Public entry point
# ---------------------------------------------------------------------------
class FertilizerRequest(BaseModel):
    crop: str = Field(min_length=2, examples=["wheat"])
    area_ha: float = Field(gt=0, le=10_000, examples=[2.5])
    temperature: float = Field(ge=-10, le=60, examples=[25])
    humidity: float = Field(ge=0, le=100, examples=[60])
    moisture: float = Field(ge=0, le=100, examples=[35])
    soil_type: SoilType = "loamy"
    nitrogen: float = Field(ge=0, le=1000, description="Soil available N, kg/ha")
    phosphorus: float = Field(ge=0, le=1000, description="Soil available P, kg/ha")
    potassium: float = Field(ge=0, le=1000, description="Soil available K, kg/ha")
    ph: float = Field(ge=0, le=14, examples=[6.8])
    language: str = "en"


class FertilizerResponse(BaseModel):
    crop: str
    area_ha: float
    per_hectare: NutrientPlan
    total: NutrientPlan
    deficiency_per_ha: dict[str, float]
    soil_status: dict[str, Literal["low", "medium", "adequate"]]
    ph: PhStatus
    schedule: list[ScheduleStep]
    similar_cases: list[SimilarCase]
    retrieval: Literal["vector", "nearest_neighbour"]
    dataset_suggestion: str | None
    advisory: str | None
    advisory_source: Literal["gemini", "none"]


def _advisory(req: FertilizerRequest, crop: str, total: NutrientPlan,
              schedule: list[ScheduleStep], cases: list[SimilarCase], ph: PhStatus) -> str | None:
    if not settings.llm_enabled:
        return None
    lines = [
        "You are an agricultural extension officer advising a small farmer in India.",
        "Use ONLY the fertilizer quantities in SOLVER OUTPUT. Never change, round or invent numbers.",
        language_instruction(req.language),
        "",
        "FARM:",
        f"crop={crop}, area={req.area_ha} ha, soil={req.soil_type}, pH={req.ph}, temperature={req.temperature}C, "
        f"humidity={req.humidity}%, soil moisture={req.moisture}%, soil N/P/K={req.nitrogen}/{req.phosphorus}/{req.potassium} kg/ha",
        "",
        "SOLVER OUTPUT (whole field):",
        f"DAP {total.dap_kg} kg, Urea {total.urea_kg} kg, MOP {total.mop_kg} kg",
        "Schedule: " + "; ".join(f"{s.stage}: {s.fertilizer} {s.amount_kg} kg" for s in schedule),
        f"pH note: {ph.advice}",
        "",
        "SIMILAR FIELD RECORDS:",
        *[f"- {case_to_text(c)}" for c in cases],
        "",
        "Write 3-5 short sentences: what to apply and when, one tip about soil health or pH, "
        "and one safety/efficiency tip (e.g. apply urea on moist soil, not before heavy rain). No markdown headings.",
    ]
    try:
        return text_of(chat_model(0.2).invoke("\n".join(lines)))
    except Exception:
        log.exception("Gemini advisory failed")
        return None


def recommend(req: FertilizerRequest) -> FertilizerResponse:
    crop = normalize_crop(req.crop)
    per_ha, total, deficiency = compute_fertilizer(crop, req.area_ha, req.nitrogen, req.phosphorus, req.potassium)
    required = CROP_NUTRIENT_REQ[crop]
    ph = ph_status(req.ph)
    schedule = application_schedule(total)
    cases, retrieval = retrieve_cases(
        crop, req.soil_type, req.temperature, req.humidity, req.moisture,
        req.nitrogen, req.phosphorus, req.potassium,
    )
    same_crop = [c.fertilizer for c in cases if c.crop.lower() == crop] or [c.fertilizer for c in cases]
    advisory = _advisory(req, crop, total, schedule, cases, ph)
    return FertilizerResponse(
        crop=crop,
        area_ha=req.area_ha,
        per_hectare=per_ha,
        total=total,
        deficiency_per_ha=deficiency,
        soil_status={
            "N": nutrient_status(req.nitrogen, required["N"]),
            "P": nutrient_status(req.phosphorus, required["P"]),
            "K": nutrient_status(req.potassium, required["K"]),
        },
        ph=ph,
        schedule=schedule,
        similar_cases=cases,
        retrieval=retrieval,
        dataset_suggestion=Counter(same_crop).most_common(1)[0][0] if same_crop else None,
        advisory=advisory,
        advisory_source="gemini" if advisory else "none",
    )
