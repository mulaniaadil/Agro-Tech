"""Gemini code paths, tested offline with a fake chat model (no API key or network needed)."""
import base64
import dataclasses
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import llm
from app.main import app
from app.services import chat, crop, disease, fertilizer

client = TestClient(app)


class FakeMessage:
    def __init__(self, content):
        self.content = content


class FakeModel:
    """Stands in for ChatGoogleGenerativeAI; records what it was sent."""

    def __init__(self, reply="Apply DAP at sowing.", structured=None):
        self.reply, self.structured, self.calls = reply, structured, []

    def invoke(self, messages):
        self.calls.append(messages)
        return self.structured if self.structured is not None else FakeMessage(self.reply)

    def with_structured_output(self, schema):
        assert schema is disease.GeminiReport
        return self


@pytest.fixture
def gemini_on(monkeypatch):
    """Pretend a key is configured, and route every model call to one FakeModel."""
    on = dataclasses.replace(llm.settings, google_api_key="test-key", enable_rag=False, enable_vit=False)
    fake = FakeModel()
    for module in (llm, fertilizer, crop, disease):
        monkeypatch.setattr(module, "settings", on)
    for module in (fertilizer, crop, disease, chat):
        monkeypatch.setattr(module, "chat_model", lambda *_args, **_kw: fake)
    return fake


def _jpeg_b64():
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), "green").save(buf, format="JPEG")
    return base64.b64encode(buf.getvalue()).decode()


def test_fertilizer_prompt_contains_solver_numbers_and_language(gemini_on):
    body = {"crop": "wheat", "area_ha": 1, "temperature": 22, "humidity": 60, "moisture": 35, "soil_type": "loamy",
            "nitrogen": 50, "phosphorus": 20, "potassium": 30, "ph": 6.8, "language": "pa"}
    data = client.post("/fertilizer/recommend", json=body).json()
    assert data["advisory"] == "Apply DAP at sowing." and data["advisory_source"] == "gemini"
    prompt = gemini_on.calls[0]
    assert "DAP 132.8 kg" in prompt and "Urea 252.4 kg" in prompt
    assert "Never change" in prompt and "Gurmukhi" in prompt


def test_crop_advisory_uses_gemini_when_configured(gemini_on):
    body = {"season": "rabi", "area_ha": 1, "temperature": 17, "humidity": 55, "moisture": 35, "soil_type": "loamy",
            "nitrogen": 60, "phosphorus": 25, "potassium": 35, "ph": 7, "language": "hi"}
    data = client.post("/crop/recommend", json=body).json()
    assert data["advisory_source"] == "gemini"
    assert "1. wheat" in gemini_on.calls[0] and "Devanagari" in gemini_on.calls[0]


def test_chat_sends_system_prompt_history_and_question(gemini_on):
    res = client.post("/chat", json={
        "message": "aur paani kab dena hai?",
        "history": [{"role": "user", "content": "gehun kab boyein?"}, {"role": "assistant", "content": "Nov 1-20."}],
        "language": "hi",
    })
    assert res.status_code == 200 and res.json()["answer"] == "Apply DAP at sowing."
    sent = gemini_on.calls[0]
    assert [type(m).__name__ for m in sent] == ["SystemMessage", "HumanMessage", "AIMessage", "HumanMessage"]
    assert "AgriBot" in sent[0].content and sent[-1].content == "aur paani kab dena hai?"


def test_disease_returns_validated_structured_report(gemini_on):
    gemini_on.structured = disease.GeminiReport(
        disease="Apple scab", disease_analysis=["Olive spots on leaf.", "Spray as advised."],
        pest_detected="Aphids", pest_analysis=["Suck sap.", "Neem oil spray."],
    )
    res = client.post("/classify-disease", json={"plant_image_base64": _jpeg_b64(), "pest_image_base64": _jpeg_b64()})
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["disease"] == "Apple scab" and data["pest_detected"] == "Aphids" and data["source"] == "gemini"
    parts = gemini_on.calls[0][0].content
    assert sum(1 for p in parts if p["type"] == "image_url") == 2


@pytest.mark.parametrize("label,conf,ok", [("Wheat___Yellow_Rust", 0.9, True), ("Wheat___Yellow_Rust", 0.3, False),
                                           ("Invalid", 0.99, False)])
def test_confidence_threshold(label, conf, ok):
    crop_name, cond = disease.pretty_label(label)
    pred = disease.Prediction(label=label, crop=crop_name, condition=cond, confidence=conf)
    assert disease.is_confident(pred) is ok


def test_low_confidence_vit_only_report_says_uncertain():
    pred = disease.Prediction(label="Rice___Brown_Spot", crop="Rice", condition="Brown Spot", confidence=0.3)
    assert disease._vit_only_report([pred]).disease == "Uncertain"
