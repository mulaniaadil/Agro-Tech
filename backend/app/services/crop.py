"""Crop recommendation: transparent rule-based scoring, optionally explained by Gemini.

Each crop has an agronomic profile (season, temperature, pH, soils, water need).
Every factor gives part of a 0-100 score, and the factors are returned so the
farmer (and an interviewer) can see *why* a crop was suggested.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field

from ..config import language_instruction, settings
from ..llm import chat_model, text_of
from .fertilizer import CROP_NUTRIENT_REQ, SoilType

log = logging.getLogger(__name__)

Season = Literal["kharif", "rabi", "zaid"]


@dataclass(frozen=True)
class CropProfile:
    seasons: frozenset[str]
    temp: tuple[float, float]  # ideal growing temperature, deg C
    ph: tuple[float, float]
    soils: frozenset[str]  # best-suited soil types
    water: Literal["low", "medium", "high"]


# Indicative profiles for Indian conditions (ICAR / state agriculture department guidance).
PROFILES: dict[str, CropProfile] = {
    "paddy": CropProfile(frozenset({"kharif"}), (20, 35), (5.0, 7.5), frozenset({"clayey", "loamy", "black"}), "high"),
    "maize": CropProfile(frozenset({"kharif", "zaid", "rabi"}), (18, 32), (5.5, 7.5), frozenset({"loamy", "sandy", "red", "black"}), "medium"),
    "cotton": CropProfile(frozenset({"kharif"}), (21, 35), (5.8, 8.0), frozenset({"black", "loamy", "clayey"}), "medium"),
    "millets": CropProfile(frozenset({"kharif", "zaid"}), (25, 38), (5.5, 8.0), frozenset({"sandy", "red", "loamy"}), "low"),
    "ground nuts": CropProfile(frozenset({"kharif", "zaid"}), (22, 33), (6.0, 7.5), frozenset({"sandy", "loamy", "red"}), "low"),
    "sugarcane": CropProfile(frozenset({"zaid", "kharif"}), (20, 38), (6.0, 8.0), frozenset({"loamy", "clayey", "black"}), "high"),
    "pulses": CropProfile(frozenset({"kharif", "rabi", "zaid"}), (18, 30), (6.0, 7.5), frozenset({"loamy", "sandy", "red", "black"}), "low"),
    "wheat": CropProfile(frozenset({"rabi"}), (10, 25), (6.0, 7.5), frozenset({"loamy", "clayey", "black"}), "medium"),
    "barley": CropProfile(frozenset({"rabi"}), (8, 25), (6.0, 8.5), frozenset({"sandy", "loamy"}), "low"),
    "oil seeds": CropProfile(frozenset({"rabi", "kharif"}), (10, 28), (6.0, 7.5), frozenset({"loamy", "sandy", "black"}), "low"),
    "tobacco": CropProfile(frozenset({"rabi"}), (20, 30), (5.5, 7.0), frozenset({"sandy", "loamy", "red"}), "medium"),
}

# Ideal soil moisture % and air humidity % for each water-need class.
MOISTURE_RANGES = {"low": (10, 35), "medium": (25, 55), "high": (45, 85)}
HUMIDITY_RANGES = {"low": (25, 60), "medium": (40, 75), "high": (60, 95)}

EDGE_SHARE = 0.7  # fraction of points kept at the edge of the ideal range


def _range_score(value: float, low: float, high: float, max_points: float, tolerance: float) -> float:
    """Graded fit: full points at the centre of the ideal range, EDGE_SHARE at its edges,
    then falling linearly to 0 at `tolerance` outside the range. Grading (instead of
    all-or-nothing) separates crops that are all "within range"."""
    centre, half = (low + high) / 2, (high - low) / 2
    if low <= value <= high:
        return max_points * (1 - (1 - EDGE_SHARE) * abs(value - centre) / half) if half else max_points
    gap = (low - value) if value < low else (value - high)
    return max(0.0, max_points * EDGE_SHARE * (1 - gap / tolerance))


def _in_range(value: float, rng: tuple[float, float]) -> bool:
    return rng[0] <= value <= rng[1]


class CropRequest(BaseModel):
    season: Season
    area_ha: float = Field(gt=0, le=10_000)
    temperature: float = Field(ge=-10, le=60)
    humidity: float = Field(ge=0, le=100)
    moisture: float = Field(ge=0, le=100)
    soil_type: SoilType
    nitrogen: float = Field(ge=0, le=1000)
    phosphorus: float = Field(ge=0, le=1000)
    potassium: float = Field(ge=0, le=1000)
    ph: float = Field(ge=0, le=14)
    language: str = "en"


class Factor(BaseModel):
    """One scoring factor. Structured (not prose) so the frontend can translate it."""

    name: Literal["temperature", "ph", "soil", "water", "nutrients"]
    ok: bool
    points: float
    max_points: float
    ideal: str = Field(description="Ideal value/range, e.g. '10-25' or 'loamy, clayey'")


class CropScore(BaseModel):
    crop: str
    score: int = Field(ge=0, le=100)
    factors: list[Factor]


class CropResponse(BaseModel):
    season: Season
    recommendations: list[CropScore]
    advisory: str | None
    advisory_source: Literal["gemini", "none"]


def _fmt(x: float) -> str:
    return f"{x:g}"


def score_crop(name: str, p: CropProfile, req: CropRequest) -> CropScore:
    """Score out of 100: temperature 30, pH 25, soil 25, water 10, nutrients 10."""
    t = _range_score(req.temperature, *p.temp, max_points=30, tolerance=10)
    ph = _range_score(req.ph, *p.ph, max_points=25, tolerance=1.5)
    soil = 25.0 if req.soil_type in p.soils else 10.0
    water = (_range_score(req.moisture, *MOISTURE_RANGES[p.water], max_points=5, tolerance=20)
             + _range_score(req.humidity, *HUMIDITY_RANGES[p.water], max_points=5, tolerance=20))
    need = CROP_NUTRIENT_REQ[name]
    supplied = sum(min(1.0, have / need[k]) for have, k in ((req.nitrogen, "N"), (req.phosphorus, "P"), (req.potassium, "K")))
    # Nutrients can be corrected with fertilizer, so only a severe shortage costs points.
    nutrients = 10 * min(1.0, supplied / 2)

    factors = [
        Factor(name="temperature", ok=_in_range(req.temperature, p.temp), points=round(t, 1), max_points=30, ideal=f"{_fmt(p.temp[0])}-{_fmt(p.temp[1])}"),
        Factor(name="ph", ok=_in_range(req.ph, p.ph), points=round(ph, 1), max_points=25, ideal=f"{_fmt(p.ph[0])}-{_fmt(p.ph[1])}"),
        Factor(name="soil", ok=soil == 25, points=soil, max_points=25, ideal=", ".join(sorted(p.soils))),
        Factor(name="water", ok=_in_range(req.moisture, MOISTURE_RANGES[p.water]), points=round(water, 1), max_points=10, ideal=p.water),
        Factor(name="nutrients", ok=supplied >= 2, points=round(nutrients, 1), max_points=10,
               ideal=f"N {_fmt(need['N'])}, P {_fmt(need['P'])}, K {_fmt(need['K'])}"),
    ]
    return CropScore(crop=name, score=round(t + ph + soil + water + nutrients), factors=factors)


def _advisory(req: CropRequest, top: list[CropScore]) -> str | None:
    if not settings.llm_enabled or not top:
        return None
    prompt = "\n".join([
        "You are an agricultural extension officer in India.",
        language_instruction(req.language),
        f"Season: {req.season}. Soil: {req.soil_type}, pH {req.ph}, moisture {req.moisture}%, "
        f"temperature {req.temperature}C, humidity {req.humidity}%, N/P/K {req.nitrogen}/{req.phosphorus}/{req.potassium} kg/ha, "
        f"area {req.area_ha} ha.",
        "A scoring model ranked these crops (do not change the ranking):",
        *[f"{i + 1}. {c.crop} (score {c.score}/100). Suitable: {', '.join(f.name for f in c.factors if f.ok) or 'none'}. "
          f"Not ideal: {', '.join(f'{f.name} (ideal {f.ideal})' for f in c.factors if not f.ok) or 'none'}"
          for i, c in enumerate(top)],
        "In 3-4 short sentences, explain why the first crop is the best choice and give 2 practical sowing tips. No markdown headings.",
    ])
    try:
        return text_of(chat_model(0.3).invoke(prompt))
    except Exception:
        log.exception("Gemini crop advisory failed")
        return None


def recommend(req: CropRequest, top_k: int = 3) -> CropResponse:
    candidates = [score_crop(name, p, req) for name, p in PROFILES.items() if req.season in p.seasons]

    def rank(c: CropScore):
        # Tie-break: prefer the crop whose ideal temperature is centred closest to today's.
        low, high = PROFILES[c.crop].temp
        return (-c.score, abs(req.temperature - (low + high) / 2))

    top = sorted(candidates, key=rank)[:top_k]
    advisory = _advisory(req, top)
    return CropResponse(
        season=req.season,
        recommendations=top,
        advisory=advisory,
        advisory_source="gemini" if advisory else "none",
    )
