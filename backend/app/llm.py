"""Lazily-created Gemini clients. Nothing here runs unless GOOGLE_API_KEY is set."""
from __future__ import annotations

from functools import lru_cache

from .config import settings


class ServiceUnavailableError(RuntimeError):
    """A feature needs a model or key that is not configured on this server."""


def require_llm() -> None:
    if not settings.llm_enabled:
        raise ServiceUnavailableError(
            "Gemini is not configured. Set GOOGLE_API_KEY in backend/.env and restart the server."
        )


@lru_cache(maxsize=4)
def chat_model(temperature: float = 0.2):
    require_llm()
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        temperature=temperature,
        google_api_key=settings.google_api_key,
    )


@lru_cache(maxsize=1)
def embeddings():
    require_llm()
    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    return GoogleGenerativeAIEmbeddings(
        model=settings.embedding_model, google_api_key=settings.google_api_key
    )


def text_of(message) -> str:
    """Extract plain text from a LangChain message (content may be str or list of parts)."""
    content = getattr(message, "content", message)
    if isinstance(content, str):
        return content.strip()
    parts = []
    for part in content or []:
        if isinstance(part, str):
            parts.append(part)
        elif isinstance(part, dict) and part.get("type") == "text":
            parts.append(part.get("text", ""))
    return "".join(parts).strip()
