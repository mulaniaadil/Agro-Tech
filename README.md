<div align="center">

# 🌱 AgroTech: Voice-First AI Crop Companion

**A multilingual smart-farming assistant: fertilizer and soil-health calculator, crop advisory, AI plant-disease detection, mandi prices and a voice chatbot (AgriBot), in English, Hindi and Punjabi.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-smartagrotechai.lovable.app-16a34a?style=for-the-badge&logo=googlechrome&logoColor=white)](https://smartagrotechai.lovable.app/)



![React](https://img.shields.io/badge/React_18-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![i18next](https://img.shields.io/badge/i18next-26A69A?logo=i18next&logoColor=white)
![Python](https://img.shields.io/badge/Python_3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?logo=langchain&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Hugging Face](https://img.shields.io/badge/Hugging_Face_ViT-FFD21E?logo=huggingface&logoColor=black)
![ChromaDB](https://img.shields.io/badge/ChromaDB-FF6F00)
![pytest](https://img.shields.io/badge/tests-31_passing-16a34a?logo=pytest&logoColor=white)

<img src="docs/screenshots/01-home-hero.png" alt="AgroTech home page" width="100%"/>

</div>

---

## 📑 Table of Contents

- [The Problem](#-the-problem)
- [The Solution](#-the-solution)
- [Key Features](#-key-features)
- [Screenshots](#-screenshots)
- [System Architecture](#️-system-architecture)
- [Tech Stack](#-tech-stack)
- [How the AI Works](#-how-the-ai-works)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [API Reference](#-api-reference)
- [Testing](#-testing)
- [Project Status & Roadmap](#️-project-status--roadmap)
- [Team & Credits](#-team--credits)

---

## 🌾 The Problem

About **86% of Indian farmers are small or marginal** (NABARD, 2022). Most of them face three root problems:

- **Knowledge gaps.** Soil-test numbers are hard to turn into "how many bags of which fertilizer", and diseases are often misidentified until the damage is done.
- **Unreliable advice.** Generic advisories ignore the farmer's own soil, crop and weather, so fertilizer is over- or under-used.
- **Poor market information.** Farmers often don't know the fair mandi price, so they sell too low.

On top of this, most agri-tech apps are **English-only and text-heavy**, which leaves out the farmers who need them most.

## 💡 The Solution

AgroTech puts five services into one web app. Every screen works in **English, Hindi (हिंदी) and Punjabi (ਪੰਜਾਬੀ)**.

| Service | What the farmer gets | How it works |
|---|---|---|
| 🧪 **Fertilizer & Soil Health** | Exact kg of **DAP, Urea and MOP** for their field, a pH verdict and a split-dose schedule | A deterministic agronomy solver does the math. RAG finds similar real farms, and Gemini explains the result in the farmer's language. |
| 🌾 **Crop Advisory** | The 3 best crops for the season, each with a 0-100 suitability score and its reasons | A transparent weighted scoring model, plus an optional Gemini explanation |
| 🐛 **Plant Disease & Pest** | Upload a leaf photo and/or a pest photo to get the diagnosis and treatment | A local **Vision Transformer** classifier plus **Gemini multimodal** analysis with validated JSON output |
| 🤖 **AgriBot** | Chat by typing, **speaking**, or sending a leaf photo, and hear the answer spoken back | Browser recording → WAV → speech-to-text → Gemini → gTTS speech |
| 📈 **Market Price** | Live mandi prices and trends | Embedded CEDA (Ashoka University) Agmarknet dashboard |

**Design principle: "the math decides, the LLM explains."** Fertilizer quantities and crop scores come from deterministic, testable code. The LLM only turns those numbers into friendly advice, and it is told never to change them. This avoids hallucinated doses, which matters because a wrong dose costs farmers money and harms the soil.

---

## ✨ Key Features

- 🌐 **Trilingual end to end.** The UI has 320+ translation keys in each language. The backend tells Gemini which script to answer in (Devanagari or Gurmukhi), and speech is recognised and spoken in the same language.
- 🧮 **Explainable fertilizer engine.** Deficiency ÷ nutrient-use efficiency → nutrient oxide → product. The nitrogen already supplied by DAP is subtracted before urea is calculated, so it isn't double-counted.
- 🔍 **RAG with graceful fallback.** A 99-row fertilizer dataset is embedded with `gemini-embedding-001` into **ChromaDB**. If no key is set, the backend falls back to a local scaled nearest-neighbour search, so the "similar farms" table always works.
- 🖼️ **Two-stage plant diagnosis.** A ViT names the disease (with a **confidence threshold**, so it reports "Uncertain" instead of guessing on crops it was never trained on). Gemini 2.5 Flash then checks both images and returns a **Pydantic-validated** structured report.
- 🎙️ **Voice that actually works in browsers.** Browsers record WebM/Opus, but speech recognisers need WAV, so the app converts audio **client-side** to 16 kHz mono PCM WAV with the Web Audio API.
- 🛟 **Degrades gracefully.** With no API key, fertilizer, crop advisory and the offline ViT still work, and the AI-only features show a clear, translated message instead of crashing.
- 📱 **Responsive and accessible.** Built with shadcn/ui on Radix primitives, with client-side routing, scroll restoration and a mobile menu.
- ✅ **Tested.** 31 backend tests cover the solver math, the scoring model, validation, CORS, and every Gemini code path (using a fake model, so the tests run offline).

---

## 📸 Screenshots

### Home page: hero, about and services
<img src="docs/screenshots/02-home-about.png" alt="About section" width="100%"/>
<img src="docs/screenshots/03-home-services.png" alt="Services section" width="100%"/>

### 🌐 Multilingual: Hindi and Punjabi
| हिंदी | ਪੰਜਾਬੀ |
|---|---|
| <img src="docs/screenshots/04-home-hindi.png" alt="Hindi home page"/> | <img src="docs/screenshots/05-home-punjabi.png" alt="Punjabi home page"/> |

### 🧪 Fertilizer & Soil Health calculator
Example: wheat on 2.5 ha of loamy soil with N 50, P 20, K 30 kg/ha and pH 6.8.
<img src="docs/screenshots/07-fertilizer-form.png" alt="Fertilizer form" width="100%"/>
<img src="docs/screenshots/08-fertilizer-report.png" alt="Fertilizer report: DAP 332.1 kg, Urea 630.9 kg" width="100%"/>
<img src="docs/screenshots/09-fertilizer-schedule.png" alt="Application schedule and similar farms" width="100%"/>

The same report in Hindi:
<img src="docs/screenshots/10-fertilizer-report-hindi.png" alt="Fertilizer report in Hindi" width="100%"/>

### 🌾 Crop Advisory
<img src="docs/screenshots/11-crop-advisory-form.png" alt="Crop advisory form" width="100%"/>
<img src="docs/screenshots/12-crop-advisory-result.png" alt="Crop advisory result: Wheat 96/100" width="100%"/>

### 🐛 Plant Disease & Pest detection
<img src="docs/screenshots/13-plant-disease-upload.png" alt="Upload leaf and pest photos" width="100%"/>
<img src="docs/screenshots/14-plant-disease-result.png" alt="Disease result" width="100%"/>

> This result was captured from the live backend **without a Gemini key**. The sample leaf is an apple leaf, which the ViT was never trained on (it knows corn, potato, rice and wheat). So instead of a confident wrong answer, the app reports **"Uncertain"**, and that is the intended behaviour. With a Gemini key, Gemini analyses both photos.

### 🤖 AgriBot and 📱 mobile view
| AgriBot (Hindi) | Mobile menu |
|---|---|
| <img src="docs/screenshots/15-agribot-chat.png" alt="AgriBot chat"/> | <img src="docs/screenshots/17-mobile-menu.png" alt="Mobile menu" width="300"/> |

### 📈 Market Price
<img src="docs/screenshots/06-market-price.png" alt="Market price dashboard" width="100%"/>

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Browser["React + TypeScript frontend (Vite)"]
        UI["Pages: Fertilizer · Crop · Disease · Market"]
        Bot["AgriBot: text · voice · photo"]
        I18N["i18next EN / HI / PA"]
        WAV["Web Audio API: WebM to 16 kHz WAV"]
        API["lib/api.ts: typed fetch client"]
        UI --> API
        Bot --> WAV --> API
    end

    subgraph Backend["FastAPI backend (Python)"]
        R["Routes + validation (Pydantic)"]
        F["Fertilizer solver (deterministic)"]
        C["Crop scoring model"]
        D["Disease service"]
        CH["Chat service"]
        V["Voice service"]
        R --> F & C & D & CH & V
    end

    subgraph AI["Models & data"]
        G["Gemini 2.5 Flash (LangChain)"]
        E["Gemini embeddings"]
        DB[("ChromaDB / k-NN fallback")]
        VIT["ViT leaf-disease model (Hugging Face, local CPU)"]
        CSV[("Fertilizer dataset CSV")]
        STT["Google Speech Recognition"]
        TTS["gTTS"]
    end

    API -- JSON over HTTP --> R
    F --> DB --> CSV
    E --> DB
    F -. explains numbers .-> G
    C -. explains ranking .-> G
    D --> VIT
    D --> G
    CH --> G
    V --> STT
    V --> CH
    V --> TTS
    UI -. iframe .-> MKT["CEDA Agmarknet dashboard"]
```

**Request flow (fertilizer example):** the form is validated in the browser and sent to `POST /fertilizer/recommend`. Pydantic validates it again. The solver computes DAP, urea and MOP, and the retriever finds the 3 most similar farms. If a key is set, Gemini receives the fixed numbers and writes advice in the farmer's language. The typed JSON response is then rendered as a report.

---

## 🧰 Tech Stack

| Layer | Technology | Why |
|---|---|---|
| UI | React 18, TypeScript, Vite (SWC) | Fast dev server, type safety |
| Styling | Tailwind CSS, shadcn/ui on Radix UI | Consistent design tokens, accessible components |
| Data fetching | TanStack React Query (`useMutation`) | Loading and error states without boilerplate |
| i18n | i18next, react-i18next, language detector | 3 languages, remembered in `localStorage` |
| Routing | React Router v6 | Client-side navigation and scroll restoration |
| API | FastAPI, Pydantic v2, Uvicorn | Automatic validation and OpenAPI docs at `/docs` |
| LLM | Gemini 2.5 Flash via `langchain-google-genai` | Multimodal, fast, structured output |
| RAG | Gemini embeddings and ChromaDB (`langchain-chroma`) | Similar-case retrieval |
| Vision | `transformers` ViT (`wambugu71/crop_leaf_diseases_vit`), PyTorch CPU | Offline disease classification |
| Voice | SpeechRecognition (Google), gTTS, Web Audio API | Speech in and speech out in EN, HI and PA |
| Tests | pytest, FastAPI `TestClient` | Fast tests that need no network |

---

## 🧠 How the AI Works

### 1. Fertilizer calculator: "the math decides, the LLM explains"

`backend/app/services/fertilizer.py`

1. **Deficiency** = crop requirement − soil value, never negative. For example, wheat needs N 120, P 40 and K 30 kg/ha.
2. **Correct for efficiency.** Plants only absorb part of what is applied, so the deficiency is divided by the recovery efficiency (N 0.5, P 0.75, K 0.7).
3. **Convert nutrient to product.**
   - P → P₂O₅ (÷ 0.4364) → **DAP** (÷ 0.46, since DAP is 46% P₂O₅)
   - DAP also contains 18% N, which is **subtracted** from the nitrogen still needed
   - remaining N → **Urea** (÷ 0.46)
   - K → K₂O (÷ 0.8301) → **MOP** (÷ 0.60)
4. Multiply by the area, and **round only at the end**.

**Worked example (1 ha of wheat, soil N 50 / P 20 / K 30):**
- P: 20 / 0.75 = 26.7 kg P → 61.1 kg P₂O₅ → **DAP 132.8 kg**, which also supplies 132.8 × 0.18 = 23.9 kg N
- N: 70 / 0.5 = 140 kg N; minus 23.9 from DAP leaves 116.1 kg → **Urea 252.4 kg**
- K: no deficiency → **MOP 0 kg**

Next, the retriever finds the 3 most similar rows in the dataset, either by Chroma vector search or by scaled Euclidean k-NN. They are shown so the farmer can see where the advice comes from. Finally, Gemini receives the fixed numbers and the instruction *"Never change these quantities"*, and writes the advice in the chosen language.

### 2. Crop advisory: a transparent scoring model

`backend/app/services/crop.py`

Each crop that grows in the chosen season (Kharif, Rabi or Zaid) gets a score out of 100:

| Factor | Points |
|---|---|
| Temperature | 30 |
| Soil pH | 25 |
| Soil type | 25 |
| Water (soil moisture + humidity) | 10 |
| Nutrients | 10 |

The scoring is **graded**: a crop gets full points at the centre of its ideal range, 70% at the edges, and then the points fall off linearly. This separates crops that are all "in range". The API returns each factor as **structured data** (`name`, `ok`, `points`, `ideal`) rather than English sentences, so the frontend can translate every reason.

### 3. Plant disease and pest detection

`backend/app/services/disease.py`

1. The image is decoded and validated (base64 or data URL, under 8 MB, and it must be a real image that Pillow can open).
2. **The ViT classifier** runs locally on CPU and returns the top-3 classes with softmax confidence. It knows 13 classes: corn, potato, rice and wheat diseases, healthy leaves, and an `Invalid` class.
3. **The confidence gate.** A classifier always picks *some* class, so below 50% confidence (or for `Invalid`) the result is treated as "Uncertain". It is not presented as a diagnosis.
4. **Gemini 2.5 Flash** receives both images plus the ViT hint (or the warning that the ViT was not confident). It returns `with_structured_output(GeminiReport)`, a Pydantic schema, so the frontend always gets valid fields.
5. The response says which path produced it: `vit+gemini`, `gemini` or `vit`.

### 4. AgriBot: voice-first chat

`backend/app/services/chat.py`, `voice.py` and `src/components/ChatBot.tsx`

- **Text:** the last 10 turns of conversation go to Gemini with an agronomy system prompt. The prompt covers safe doses, referrals to the local Krishi Vigyan Kendra (KVK), and the Kisan Call Centre number 1800-180-1551.
- **Voice:**
  1. `MediaRecorder` records the audio, and the Web Audio API resamples it to **16 kHz mono WAV**.
  2. The backend transcribes it with Google speech recognition (`en-IN`, `hi-IN` or `pa-IN`), with Gemini audio transcription as a fallback.
  3. The text is answered like a normal chat message.
  4. **gTTS** speaks the answer as an MP3 file, which is served from `/audio` and deleted after 1 hour.
- **Photo:** an image dropped into the chat goes through the same disease pipeline.

---

## 📂 Project Structure

```
AgroTech/
├── src/                          # React frontend
│   ├── pages/                    # Index, MarketPrice, Fertilizer, CropAdvisory, PlantDisease
│   ├── components/
│   │   ├── ChatBot.tsx           # AgriBot: text, voice, photo
│   │   ├── FarmConditionsFields.tsx  # shared soil/weather form fields
│   │   ├── ApiErrorAlert.tsx     # friendly, translated API errors
│   │   ├── Navigation.tsx, ServicesSection.tsx, ScrollToTop.tsx, ...
│   │   └── ui/                   # shadcn/ui components
│   ├── lib/
│   │   ├── api.ts                # typed API client (VITE_API_URL)
│   │   ├── wav.ts                # WebM/Opus → 16 kHz WAV encoder
│   │   ├── farm.ts, crops.ts, errors.ts
│   │   └── i18n.ts
│   └── locales/                  # en.json, hi.json, pa.json
├── backend/
│   ├── app/
│   │   ├── main.py               # FastAPI app, routes, CORS, error handlers
│   │   ├── config.py             # settings from environment / .env
│   │   ├── llm.py                # Gemini chat + embedding factories
│   │   └── services/             # fertilizer, crop, disease, chat, voice
│   ├── tests/                    # pytest suite (31 tests, offline)
│   ├── data/Fertilizer_recommendation.csv
│   ├── sample_images/            # demo leaf and pest images
│   ├── prototypes/               # original hackathon scripts and notebook
│   ├── requirements.txt          # API dependencies
│   ├── requirements-ml.txt       # PyTorch + transformers (local ViT)
│   └── .env.example
├── docs/
│   ├── screenshots/
│   └── INTERVIEW_GUIDE.md        # full explanation, from basics to advanced
├── .env.example                  # VITE_API_URL
└── package.json
```

---

## 🚀 Getting Started

> 🌐 **Live demo:** [smartagrotechai.lovable.app](https://smartagrotechai.lovable.app/). It hosts the frontend only, with no backend, so the pages that need the API (fertilizer, crop advisory, disease detection, AgriBot) only work when you run the project locally with the steps below.

### Prerequisites
- **Node.js 18+**
- **Python 3.11+** (developed on 3.13)
- Optional: a free **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/app/apikey)

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Optional: local ViT disease model (CPU build of PyTorch, about 200 MB, plus a ~350 MB model download on first use)
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-ml.txt

cp .env.example .env          # then paste your GOOGLE_API_KEY into .env
uvicorn app.main:app --reload --port 8000
```

Interactive API docs are then available at **http://localhost:8000/docs**.

### 2. Frontend (React)

```bash
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:8000
npm run dev                   # http://localhost:8080
```

### What works without a Gemini key?

| Feature | Without key | With key |
|---|---|---|
| Fertilizer calculator | ✅ Full report (math, schedule, similar farms) | + AI advice in the chosen language, + vector RAG |
| Crop advisory | ✅ Ranking, scores and reasons | + AI explanation |
| Plant disease | ✅ Offline ViT (corn, potato, rice, wheat) | + Gemini analysis of any crop and of pests |
| AgriBot chat and voice | ❌ Shows a friendly "not available" message | ✅ |
| Market price | ✅ (external dashboard) | ✅ |

---

## 🔌 API Reference

| Method | Route | Body → Response |
|---|---|---|
| GET | `/health` | → `{ status, llm_enabled, gemini_model, vit_available }` |
| GET | `/fertilizer/crops` | → supported crop list |
| POST | `/fertilizer/recommend` | `{ crop, area_ha, temperature, humidity, moisture, soil_type, nitrogen, phosphorus, potassium, ph, language }` → `{ per_hectare, total, deficiency_per_ha, soil_status, ph, schedule, similar_cases, retrieval, advisory, ... }` |
| POST | `/crop/recommend` | same soil and weather fields + `season` → `{ recommendations: [{ crop, score, factors[] }], advisory }` |
| POST | `/classify-disease` | `{ plant_image_base64?, pest_image_base64?, language }` → `{ disease, disease_analysis[], pest_detected, pest_analysis[], model_predictions[], source }` |
| POST | `/chat` | `{ message, history[], language }` → `{ answer }` |
| POST | `/voice/process` | `{ audio (base64 WAV), language }` → `{ transcript, answer, audio_url }` |

Errors use standard HTTP codes: **422** for invalid input (with a readable message) and **503** when an AI feature needs a key or model that isn't configured.

---

## ✅ Testing

```bash
cd backend
python -m pytest -q          # 31 passed
```

The suite runs fully offline. Gemini is replaced by a fake model that records its prompts, so the tests can check that, for example, the fertilizer prompt contains the solver's exact numbers and the "answer in Gurmukhi" instruction.

Frontend checks:

```bash
npx tsc -p tsconfig.app.json --noEmit
npm run lint
npm run build
```

---



**Expected impact:**
- **Economic:** +12–20% yield, −10% input cost and 5–15% higher realised income.
- **Environmental:** ICAR-aligned safe doses.
- **Policy fit:** Digital Agriculture Mission, PM-KISAN and the Soil Health Card scheme.

---

- Market data: [CEDA, Ashoka University: Agmarknet dashboard](https://agmarknet.ceda.ashoka.edu.in/)
- Disease model: [`wambugu71/crop_leaf_diseases_vit`](https://huggingface.co/wambugu71/crop_leaf_diseases_vit) on Hugging Face
- UI components: [shadcn/ui](https://ui.shadcn.com/)

