"""Voice assistant: speech -> text -> AgriBot answer -> speech.

Pipeline (same idea as the Audior.ipynb prototype, now as an API):
1. Transcribe the farmer's WAV recording in their language
   (Google Speech Recognition, free; Gemini audio understanding as a fallback).
2. Answer with AgriBot directly in that language (no translate-in/translate-out round trip needed).
3. Convert the answer to speech with gTTS and return a URL to the MP3.
"""
from __future__ import annotations

import base64
import binascii
import io
import logging
import time
import uuid

from pydantic import BaseModel

from ..config import normalize_language, settings
from ..llm import ServiceUnavailableError, chat_model, text_of
from . import chat

log = logging.getLogger(__name__)

SPEECH_LOCALES = {"en": "en-IN", "hi": "hi-IN", "pa": "pa-IN"}
AUDIO_TTL_SECONDS = 60 * 60


class VoiceRequest(BaseModel):
    audio: str  # base64 WAV (16-bit PCM)
    language: str = "en"


class VoiceResponse(BaseModel):
    transcript: str
    answer: str
    audio_url: str | None


def _decode(audio_b64: str) -> bytes:
    if audio_b64.lstrip().startswith("data:"):
        audio_b64 = audio_b64.split(",", 1)[1]
    try:
        raw = base64.b64decode(audio_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Audio is not valid base64.") from exc
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise ValueError("Recording is too long.")
    if raw[:4] != b"RIFF" or raw[8:12] != b"WAVE":
        raise ValueError("Audio must be a WAV file (the web app converts recordings to WAV).")
    return raw


def _transcribe_google(wav: bytes, lang: str) -> str | None:
    try:
        import speech_recognition as sr
    except ImportError:
        return None
    recognizer = sr.Recognizer()
    try:
        with sr.AudioFile(io.BytesIO(wav)) as source:
            audio = recognizer.record(source)
        return recognizer.recognize_google(audio, language=SPEECH_LOCALES[lang]).strip()
    except sr.UnknownValueError:
        return ""
    except Exception:
        log.exception("Google speech recognition failed")
        return None


def _transcribe_gemini(wav: bytes, lang: str) -> str | None:
    if not settings.llm_enabled:
        return None
    from langchain_core.messages import HumanMessage

    message = HumanMessage(content=[
        {"type": "text", "text": "Transcribe this farmer's speech exactly, in the original language and script. "
                                 "Return only the transcript."},
        {"type": "media", "mime_type": "audio/wav", "data": base64.b64encode(wav).decode("ascii")},
    ])
    try:
        return text_of(chat_model(0.0).invoke([message]))
    except Exception:
        log.exception("Gemini transcription failed")
        return None


def _speak(text: str, lang: str) -> str | None:
    try:
        from gtts import gTTS
    except ImportError:
        return None
    settings.audio_dir.mkdir(parents=True, exist_ok=True)
    _cleanup_old_audio()
    name = f"{uuid.uuid4().hex}.mp3"
    try:
        gTTS(text=text, lang=lang).save(str(settings.audio_dir / name))
    except Exception:
        log.exception("Text-to-speech failed")
        return None
    return f"/audio/{name}"


def _cleanup_old_audio() -> None:
    cutoff = time.time() - AUDIO_TTL_SECONDS
    for f in settings.audio_dir.glob("*.mp3"):
        if f.stat().st_mtime < cutoff:
            f.unlink(missing_ok=True)


def process(req: VoiceRequest) -> VoiceResponse:
    lang = normalize_language(req.language)
    wav = _decode(req.audio)

    transcript = _transcribe_google(wav, lang)
    if not transcript:
        transcript = _transcribe_gemini(wav, lang) or transcript
    if transcript is None:
        raise ServiceUnavailableError("Speech recognition is unavailable right now. Please type your question.")
    if not transcript:
        raise ValueError("Sorry, I could not hear any words. Please speak clearly and try again.")

    reply = chat.answer(transcript, language=lang)
    return VoiceResponse(transcript=transcript, answer=reply, audio_url=_speak(reply, lang))
