import base64
import io
import math

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.services import crop, fertilizer

client = TestClient(app)


# ---------------- fertilizer solver ----------------
def test_solver_worked_example():
    """1 ha wheat, soil N=50, P=20, K=30 -> the README's worked example."""
    per_ha, total, deficiency = fertilizer.compute_fertilizer("wheat", 1.0, 50, 20, 30)
    assert deficiency == {"N": 70.0, "P": 20.0, "K": 0.0}
    assert per_ha.n_need_kg == 140.0
    assert math.isclose(per_ha.dap_kg, 132.8, abs_tol=0.1)
    assert math.isclose(per_ha.urea_kg, 252.4, abs_tol=0.1)
    assert per_ha.mop_kg == 0.0
    assert total == per_ha


def test_solver_scales_with_area_and_handles_rich_soil():
    per_ha, total, _ = fertilizer.compute_fertilizer("maize", 2.5, 0, 0, 0)
    assert math.isclose(total.urea_kg, per_ha.urea_kg * 2.5, abs_tol=0.2)
    rich, _, deficiency = fertilizer.compute_fertilizer("wheat", 1, 500, 500, 500)
    assert deficiency == {"N": 0.0, "P": 0.0, "K": 0.0}
    assert rich.dap_kg == rich.urea_kg == rich.mop_kg == 0.0


def test_dap_nitrogen_is_not_double_counted():
    per_ha, _, _ = fertilizer.compute_fertilizer("pulses", 1, 0, 0, 0)
    n_supplied = per_ha.dap_kg * fertilizer.DAP_N + per_ha.urea_kg * fertilizer.UREA_N
    assert math.isclose(n_supplied, max(per_ha.n_need_kg, per_ha.dap_kg * fertilizer.DAP_N), abs_tol=0.2)


def test_crop_aliases_and_unknown_crop():
    assert fertilizer.normalize_crop("Rice") == "paddy"
    assert fertilizer.normalize_crop(" chana ") == "pulses"
    with pytest.raises(ValueError):
        fertilizer.normalize_crop("dragonfruit")


@pytest.mark.parametrize("ph,category", [(5.0, "strongly_acidic"), (6.0, "acidic"), (7.0, "optimal"),
                                         (8.0, "alkaline"), (9.0, "strongly_alkaline")])
def test_ph_categories(ph, category):
    assert fertilizer.ph_status(ph).category == category


def test_schedule_splits_urea_and_sums_to_total():
    _, total, _ = fertilizer.compute_fertilizer("wheat", 2, 40, 10, 10)
    steps = fertilizer.application_schedule(total)
    urea = sum(s.amount_kg for s in steps if s.fertilizer == "Urea")
    assert math.isclose(urea, total.urea_kg, abs_tol=0.1)
    assert {s.stage for s in steps} == {"basal", "first_top_dressing", "second_top_dressing"}


FERT_BODY = {
    "crop": "wheat", "area_ha": 2.5, "temperature": 24, "humidity": 60, "moisture": 32,
    "soil_type": "loamy", "nitrogen": 50, "phosphorus": 20, "potassium": 30, "ph": 6.8, "language": "hi",
}


def test_fertilizer_endpoint_works_without_gemini():
    res = client.post("/fertilizer/recommend", json=FERT_BODY)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["total"]["dap_kg"] == pytest.approx(332.1, abs=0.2)
    assert data["retrieval"] == "nearest_neighbour"
    assert len(data["similar_cases"]) == 3
    assert data["similar_cases"][0]["crop"] == "Wheat"
    assert data["advisory"] is None and data["advisory_source"] == "none"
    assert data["ph"]["category"] == "optimal"


def test_fertilizer_endpoint_validation():
    assert client.post("/fertilizer/recommend", json={**FERT_BODY, "crop": "dragonfruit"}).status_code == 422
    assert client.post("/fertilizer/recommend", json={**FERT_BODY, "area_ha": 0}).status_code == 422
    assert client.post("/fertilizer/recommend", json={**FERT_BODY, "ph": 15}).status_code == 422


# ---------------- crop advisory ----------------
CROP_BODY = {
    "season": "rabi", "area_ha": 3, "temperature": 20, "humidity": 55, "moisture": 35, "soil_type": "loamy",
    "nitrogen": 60, "phosphorus": 25, "potassium": 35, "ph": 7.0, "language": "en",
}


def test_rabi_loamy_recommends_wheat_first():
    res = client.post("/crop/recommend", json={**CROP_BODY, "temperature": 17})
    assert res.status_code == 200, res.text
    recs = res.json()["recommendations"]
    assert recs[0]["crop"] == "wheat"
    assert len(recs) == 3
    assert all(0 <= r["score"] <= 100 for r in recs)
    assert all(crop.PROFILES[r["crop"]].seasons >= {"rabi"} for r in recs)
    assert {f["name"] for f in recs[0]["factors"]} == {"temperature", "ph", "soil", "water", "nutrients"}


def test_warmer_rabi_still_lists_wheat():
    recs = client.post("/crop/recommend", json=CROP_BODY).json()["recommendations"]
    assert "wheat" in [r["crop"] for r in recs]


def test_hot_dry_sandy_kharif_prefers_millets():
    body = {**CROP_BODY, "season": "kharif", "temperature": 33, "humidity": 40, "moisture": 15, "soil_type": "sandy"}
    assert client.post("/crop/recommend", json=body).json()["recommendations"][0]["crop"] == "millets"


def test_kharif_wet_clay_recommends_paddy():
    body = {**CROP_BODY, "season": "kharif", "temperature": 30, "humidity": 80, "moisture": 60,
            "soil_type": "clayey", "ph": 6.5}
    recs = client.post("/crop/recommend", json=body).json()["recommendations"]
    assert recs[0]["crop"] == "paddy"


# ---------------- disease / chat / voice ----------------
def _jpeg_b64() -> str:
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), (40, 160, 60)).save(buf, format="JPEG")
    return base64.b64encode(buf.getvalue()).decode()


def test_disease_needs_an_image():
    res = client.post("/classify-disease", json={"plant_image_base64": "", "pest_image_base64": ""})
    assert res.status_code == 422


def test_disease_rejects_non_image():
    res = client.post("/classify-disease", json={"plant_image_base64": base64.b64encode(b"hello").decode()})
    assert res.status_code == 422
    assert "not a supported image" in res.json()["detail"]


def test_disease_without_any_model_returns_503():
    res = client.post("/classify-disease", json={"plant_image_base64": _jpeg_b64()})
    assert res.status_code == 503


def test_chat_without_key_returns_503():
    res = client.post("/chat", json={"message": "Best time to sow wheat?", "language": "hi"})
    assert res.status_code == 503
    assert "GOOGLE_API_KEY" in res.json()["detail"]


def test_voice_rejects_non_wav():
    res = client.post("/voice/process", json={"audio": base64.b64encode(b"not audio").decode()})
    assert res.status_code == 422


def test_health_and_crops():
    assert client.get("/health").json()["llm_enabled"] is False
    assert "wheat" in client.get("/fertilizer/crops").json()


def test_cors_allows_frontend_origin():
    res = client.options("/chat", headers={
        "Origin": "http://localhost:8080",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
    })
    assert res.headers.get("access-control-allow-origin") == "http://localhost:8080"
