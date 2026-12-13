"""Central settings, read once from environment variables / backend/.env."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    google_api_key: str = field(default_factory=lambda: os.getenv("GOOGLE_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))
    embedding_model: str = field(
        default_factory=lambda: os.getenv("EMBEDDING_MODEL", "models/gemini-embedding-001")
    )
    enable_vit: bool = field(default_factory=lambda: _bool("ENABLE_VIT", True))
    vit_model: str = field(
        default_factory=lambda: os.getenv("VIT_MODEL", "wambugu71/crop_leaf_diseases_vit")
    )
    vit_min_confidence: float = field(default_factory=lambda: float(os.getenv("VIT_MIN_CONFIDENCE", "0.5")))
    enable_rag: bool = field(default_factory=lambda: _bool("ENABLE_RAG", True))
    allowed_origins: list[str] = field(
        default_factory=lambda: _list(
            "ALLOWED_ORIGINS",
            "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173",
        )
    )
    max_upload_mb: float = field(default_factory=lambda: float(os.getenv("MAX_UPLOAD_MB", "8")))

    data_dir: Path = BACKEND_DIR / "data"
    audio_dir: Path = BACKEND_DIR / "static" / "audio"
    chroma_dir: Path = BACKEND_DIR / ".chroma"

    @property
    def llm_enabled(self) -> bool:
        return bool(self.google_api_key)

    @property
    def fertilizer_csv(self) -> Path:
        return self.data_dir / "Fertilizer_recommendation.csv"


settings = Settings()

# UI language code -> (English name, script hint) used in prompts.
LANGUAGES: dict[str, tuple[str, str]] = {
    "en": ("English", "simple English"),
    "hi": ("Hindi", "Hindi in Devanagari script"),
    "pa": ("Punjabi", "Punjabi in Gurmukhi script"),
}


def normalize_language(code: str | None) -> str:
    """Map 'hi-IN', 'en-US', None, ... onto one of the supported codes."""
    short = (code or "en").split("-")[0].lower()
    return short if short in LANGUAGES else "en"


def language_instruction(code: str) -> str:
    name, script = LANGUAGES[normalize_language(code)]
    return f"Write the answer in {script} ({name}). Use words a farmer would use; avoid jargon."
