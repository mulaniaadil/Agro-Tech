"""AgriBot: a multilingual farming assistant on top of Gemini."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from ..config import language_instruction
from ..llm import chat_model, require_llm, text_of

SYSTEM_PROMPT = """You are AgriBot, a friendly farming assistant for small farmers in India (AgroTech app).
Help with crops, sowing time, soil health, fertilizer, irrigation, plant diseases, pests, weather risks,
mandi prices and government schemes (PM-KISAN, Soil Health Card, PMFBY crop insurance).
Rules:
- Be practical and short: at most 120 words, use short sentences or 2-5 bullet points.
- Prefer low-cost and organic options first. For chemicals, say to follow the label dose and wear protection.
- If you are unsure or the problem is serious, advise contacting the nearest Krishi Vigyan Kendra (KVK)
  or the Kisan Call Centre 1800-180-1551.
- The app has tools the farmer can open: Market Price, Fertilizer calculator, Crop Advisory, Plant Disease
  detection (photo upload). Suggest the right one when useful.
- Politely decline questions unrelated to farming or rural life."""


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, description="Earlier turns, oldest first")
    language: str = "en"


class ChatResponse(BaseModel):
    answer: str


def answer(message: str, history: list[ChatTurn] | None = None, language: str = "en") -> str:
    require_llm()
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

    messages = [SystemMessage(content=f"{SYSTEM_PROMPT}\n{language_instruction(language)}")]
    for turn in (history or [])[-10:]:  # keep the prompt small: last 10 turns
        cls = HumanMessage if turn.role == "user" else AIMessage
        messages.append(cls(content=turn.content))
    messages.append(HumanMessage(content=message))
    return text_of(chat_model(0.4).invoke(messages))


def chat(req: ChatRequest) -> ChatResponse:
    return ChatResponse(answer=answer(req.message, req.history, req.language))
