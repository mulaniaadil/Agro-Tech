"""AgroTech API. Run from the backend folder:  uvicorn app.main:app --reload --port 8000"""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .llm import ServiceUnavailableError
from .services import chat, crop, disease, fertilizer, voice

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="AgroTech API",
    description="AI services for farmers: fertilizer calculator, crop advisory, plant disease & pest "
                "detection, and the multilingual AgriBot (text + voice).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

settings.audio_dir.mkdir(parents=True, exist_ok=True)
app.mount("/audio", StaticFiles(directory=settings.audio_dir), name="audio")


@app.exception_handler(ValueError)
async def bad_input(_: Request, exc: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.exception_handler(ServiceUnavailableError)
async def unavailable(_: Request, exc: ServiceUnavailableError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.get("/health", tags=["meta"])
def health():
    return {
        "status": "ok",
        "llm_enabled": settings.llm_enabled,
        "gemini_model": settings.gemini_model if settings.llm_enabled else None,
        "vit_available": disease.vit_available(),
    }


@app.get("/fertilizer/crops", tags=["fertilizer"])
def fertilizer_crops() -> list[str]:
    return fertilizer.supported_crops()


# Model calls are blocking, so they run in a worker thread to keep the event loop free.
@app.post("/fertilizer/recommend", response_model=fertilizer.FertilizerResponse, tags=["fertilizer"])
async def fertilizer_recommend(req: fertilizer.FertilizerRequest):
    return await run_in_threadpool(fertilizer.recommend, req)


@app.post("/crop/recommend", response_model=crop.CropResponse, tags=["crop advisory"])
async def crop_recommend(req: crop.CropRequest):
    return await run_in_threadpool(crop.recommend, req)


@app.post("/classify-disease", response_model=disease.DiseaseResponse, tags=["plant disease"])
async def classify_disease(req: disease.DiseaseRequest):
    return await run_in_threadpool(disease.analyze, req)


@app.post("/chat", response_model=chat.ChatResponse, tags=["agribot"])
async def chat_endpoint(req: chat.ChatRequest):
    return await run_in_threadpool(chat.chat, req)


@app.post("/voice/process", response_model=voice.VoiceResponse, tags=["agribot"])
async def voice_process(req: voice.VoiceRequest):
    return await run_in_threadpool(voice.process, req)
