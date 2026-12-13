# AgroTech (Team SynerPheonix, SIH 2025): Complete Interview Preparation Guide

> Read this top to bottom once, then use the **Q&A sections** for revision.
> Everything here is based on the actual code in the repository.

---

## PART 0: Your 30-second pitch (memorize this)

> "AgroTech is a voice-first, multilingual farming assistant that our team, SynerPheonix, built for Smart India Hackathon 2025. A farmer can get the exact kg of **DAP, urea and potash** for their field, the **best crops for the season**, a **diagnosis from a leaf or pest photo**, and **mandi prices**, and can ask **AgriBot** questions by typing or speaking, in English, Hindi or Punjabi.
>
> The frontend is **React + TypeScript + Tailwind + shadcn/ui** with **i18next**. The backend is **FastAPI**. The key design decision is **'the math decides, the LLM explains'**: fertilizer doses and crop scores come from deterministic, unit-tested code, and **Gemini** only explains them in the farmer's language. Disease detection combines a local **Vision Transformer** with **Gemini multimodal** analysis that returns **Pydantic-validated JSON**, and the fertilizer advice is grounded with **RAG over ChromaDB**."

**2-minute version:** add the problem (86% of Indian farmers are small or marginal; they misuse fertilizer, misidentify disease, sell below fair prices, and most apps are English-only). Then add one technical highlight: the deterministic solver, the ViT confidence gate, or the browser WAV conversion for voice. Finish with one honest limitation: the team's EfficientNetB3 pest model, offline mode and SMS/IVR are still roadmap items.

---

### Your role (say this clearly)
> "In Team SynerPheonix I worked on the **frontend**, the React + TypeScript interface, the Hindi/Punjabi translations and the AgriBot chat UI, and on **research and the pitch**: the farmer problem research and our SIH 2025 proposal deck. The backend and the AI models were built by teammates, but I know how they work because the frontend is built around their API."

Parts 2 and 5 are your home ground, so go deepest there. For Part 3, aim to explain the *design*, not to claim you wrote it.

---

## PART 1: The basics (what the project is)

### 1.1 What problem does it solve?
Four real farmer pain points:
1. **Price:** farmers don't know the fair mandi price, so middlemen underpay them.
2. **Fertilizer:** they guess quantities. Too much wastes money and damages soil, and too little lowers yield.
3. **Disease and pests:** wrong identification leads to the wrong pesticide, lost crop and wasted money.
4. **Language:** most apps are English-only, while many farmers read only Hindi or Punjabi, or prefer to speak.

### 1.2 Who is the user?
A small farmer in North India (Punjab, Haryana, UP) with a smartphone. That is why the app supports Hindi and Punjabi, is mobile-responsive, and includes a voice assistant.

### 1.3 The two halves of the project

| Half | Language | What's in it |
|---|---|---|
| **Frontend** (website) | TypeScript / React | Pages, forms, translations, the AgriBot UI, audio → WAV conversion |
| **Backend** (`backend/app`) | Python / FastAPI | Fertilizer solver + RAG, crop scoring, ViT + Gemini disease detection, chat, voice |

They communicate over **HTTP with JSON**. The frontend reads the backend address from the `VITE_API_URL` environment variable (default `http://localhost:8000`), and every call goes through one typed client, `src/lib/api.ts`.

The original hackathon Python scripts are kept in `backend/prototypes/`. The backend in `backend/app/` is the cleaned-up, tested version of those ideas.

---

## PART 2: The frontend, step by step

### 2.1 How the app starts (boot sequence)
1. The browser loads **`index.html`**. It has an empty `<div id="root">` and SEO meta tags (title, description, Open Graph for WhatsApp/Facebook previews, Twitter cards).
2. That page loads **`src/main.tsx`**, which:
   - imports `./lib/i18n` (sets up translations **before** anything renders)
   - imports `index.css` (Tailwind and the design tokens)
   - calls `createRoot(document.getElementById("root")).render(<App />)`. This is the **React 18** API.
3. **`App.tsx`** wraps everything in providers:
   - `QueryClientProvider` from TanStack React Query (data-fetching cache)
   - `TooltipProvider` (Radix tooltips)
   - `Toaster` and `Sonner` (toast notifications)
   - `BrowserRouter` with `Routes` (page navigation)
   - `<ChatBot />` sits **outside** `<Routes>`, so the chat button appears on **every page**.

### 2.2 Routing (React Router v6)

| URL | Component |
|---|---|
| `/` | `Index` (Hero + About + Services + Footer) |
| `/market-price` | `MarketPrice` |
| `/fertilizer` | `Fertilizer` |
| `/crop-advisory` | `CropAdvisory` |
| `/plant-disease` | `PlantDisease` |
| `*` | `NotFound` (404 page; it also logs the bad path with `console.error`) |

**Interview point:** the catch-all `*` route must come **last**, which the code comments call out.

**Honest improvement:** the navbar uses plain `<a href>` tags instead of React Router's `<Link>`. Every click therefore does a **full page reload** instead of a client-side transition. Switching to `<Link to>` would make navigation instant. This is a good example of something you'd improve.

### 2.3 Styling: Tailwind CSS + design tokens
- **Tailwind** is utility-first CSS: you write `className="px-4 py-2 rounded-lg"` instead of writing separate CSS files.
- `index.css` defines **CSS variables in HSL**, for example `--primary: 120 60% 25%` (a farm green) and `--secondary` (a warm earth tone).
- `tailwind.config.ts` maps them: `primary: "hsl(var(--primary))"`. Changing **one variable re-themes the whole app**, and that is also how dark mode works.
- `lib/utils.ts` has `cn()`, which is `clsx` + `tailwind-merge`. It merges class names and resolves Tailwind conflicts (for example `p-2` vs `p-4`, where the last one wins).

### 2.4 Components: shadcn/ui and Radix
- **shadcn/ui** is not an npm library. Its components are **copied into your code** (`src/components/ui/`, 49 files), so you own and can edit them.
- They are built on **Radix UI**, which provides **accessible, unstyled primitives**: keyboard navigation, focus trapping, and ARIA attributes for Select, Dialog, Tabs and so on.
- **Why that matters:** accessibility without writing it yourself.

### 2.5 Multilingual support (i18next): a likely interview topic
**Files:** `src/lib/i18n.ts` and `src/locales/en.json`, `hi.json`, `pa.json` (320+ keys each).

**How it works:**
1. Each JSON file has the **same keys** with different text:
   `"navbar": { "home": "Home" }` vs `"navbar": { "home": "होम" }`.
2. `i18n.ts` registers the three languages, sets `fallbackLng: 'en'`, and uses **`LanguageDetector`** with detection order `['localStorage', 'navigator']`. So it **first checks whether the user picked a language before**, then falls back to the **browser language**.
3. In any component: `const { t } = useTranslation();` then `{t('hero.headline')}`.
4. Many calls pass a **default value**: `t('services.cta.title', 'Ready to Transform Your Farm?')`. If a key is missing, the English default shows instead of a broken key.
5. **`LanguageSelector.tsx`** calls `i18n.changeLanguage(code)` and saves the choice to `localStorage`, so it survives page reloads.
6. `interpolation: { escapeValue: false }`, because **React already escapes** text, which prevents XSS. Escaping twice would show `&amp;` and similar entities.

**Why does the UI update instantly when the language changes?** `useTranslation()` is a hook that **subscribes** to i18next's `languageChanged` event, so every component using `t()` re-renders.

**A real bug that was found and fixed:** when the browser language is `en-US` and nothing is saved yet, i18next's language is `"en-US"`, which matches none of `en`, `hi` or `pa`, so the dropdown label was blank. The fix:
- `supportedLngs: ['en','hi','pa']` plus `nonExplicitSupportedLngs: true` and `load: 'languageOnly'` in `i18n.ts`, so `en-US` resolves to `en`;
- the selector reads `i18n.resolvedLanguage` instead of `i18n.language`;
- a `languageChanged` listener also sets `<html lang>`, which helps screen readers and fonts.

**Translating data, not just labels.** The crop API returns structured factors (`{name: "ph", ok: true, ideal: "6-7.5"}`) rather than English sentences, so the UI can show them as `t('factors.ph')` in any language. If the API had returned prose, it could only ever be shown in English.

### 2.6 Navigation bar
- `useEffect` adds a **scroll listener**: once `window.scrollY > 50`, `isScrolled` becomes true and the nav becomes sticky with a background.
- It **returns a cleanup function** (`removeEventListener`). Without it, every re-mount would add another listener, which is a **memory leak**.
- On mobile (`md:hidden`), a hamburger button toggles `isMobileMenuOpen`.

**Bug fixed: full page reloads.** The nav links were plain `<a href>` tags, so every click reloaded the whole app (the JS bundle re-ran and chat state reset). They were changed to React Router `<Link to>`, which does client-side navigation. Because the SPA no longer reloads, the scroll position carried over between pages, so a small `ScrollToTop` component was added. It calls `window.scrollTo(0, 0)` whenever `useLocation().pathname` changes.

### 2.7 Scroll animations (IntersectionObserver)
`AboutSection` and `ServicesSection` use:
```ts
const observer = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) setIsVisible(true);
}, { threshold: 0.1 });
```
- When 10% of the section enters the screen, `isVisible` becomes true and the CSS class `fade-in-up animate` plays the animation.
- **Why not a scroll listener?** IntersectionObserver runs **off the main thread** and is far cheaper than calculating positions on every scroll event.
- `stagger-1`, `stagger-2` and so on add delays, so cards appear one after another.

### 2.8 Market Price page
- Embeds the **CEDA Agmarknet dashboard (Ashoka University)** in an `<iframe>` with `sandbox="allow-scripts allow-same-origin allow-forms"` (a security restriction on what the embedded page can do).
- A CSS trick (`top-[-90px]`) hides the embedded site's own header.
- The same file also contains a fuller **`MarketPriceSearch`** component that is **written but not yet used**:
  - builds query params with `URLSearchParams` (commodity, state, district, market, dates)
  - parses an unpredictable API shape defensively (`data`, `data.results` or `data.data`) and tries several field names (`min_price`, `min`, `price_min`)
  - computes **summary statistics**: average modal price, min, max, and **% change** (first-half average vs second-half average)
  - draws **Recharts** line and bar charts
  - **CSV export:** builds a string → `Blob` → `URL.createObjectURL` → creates a hidden `<a download>` → clicks it
- **Why the iframe for now?** It's quick and shows real government data immediately. The trade-off is that you can't style it or read its data.

### 2.9 Shared building blocks for the forms
- **`FarmConditionsFields.tsx`** holds the 9 soil and weather inputs shared by the Fertilizer and Crop pages (area, temperature, humidity, moisture, soil type, N, P, K, pH). Each field has `min`, `max` and `step`, so the browser validates it before anything is sent. Writing it once means the two pages can't drift apart.
- **`lib/farm.ts`** keeps form values as strings (what inputs give you) and converts them to numbers in one place, `toPayload()`.
- **`lib/api.ts`** is a typed `fetch` wrapper. It turns network failures into `ApiError(status 0)` and FastAPI's `{detail}` into a readable message, and has one function per endpoint (`recommendFertilizer`, `classifyDisease`, ...).
- **`ApiErrorAlert` + `lib/errors.ts`** map errors to farmer-friendly, translated text. For example, status 0 becomes "Cannot reach the AgroTech server", and 503 becomes "This AI feature is not available right now".
- **TanStack Query `useMutation`** provides `isPending`, `error` and `data`, so there's no hand-written loading or error state.

### 2.10 Fertilizer page
1. The farmer picks a crop (11 crops) and fills the shared fields.
2. `useMutation(recommendFertilizer)` sends `POST /fertilizer/recommend`.
3. The report shows:
   - **DAP / Urea / MOP**: the total for the whole field, plus the per-hectare amount
   - **nutrient chips**: Low / Medium / Adequate, with "70 kg/ha short of crop need"
   - **a pH card** (5 categories, with advice)
   - **a split-dose schedule**: DAP and MOP at sowing; urea split 50/25/25
   - **"Similar farms in our dataset"**, the RAG evidence
   - **the AI advisory**, or a note explaining that the numbers come from a formula and Gemini isn't configured
4. Print and "New analysis" buttons. The page also smooth-scrolls to the report.

### 2.11 Crop Advisory page
- Same form, plus a **season** select: **Kharif** (monsoon, June to October, e.g. paddy and cotton), **Rabi** (winter, e.g. wheat and mustard), **Zaid** (summer).
- The result shows the top crop and 2 alternatives, each with a **0–100 suitability bar** and 5 translated factor lines (✓ suitable / ✗ not ideal, with the ideal range).

### 2.12 Plant Disease page
1. Two upload cards (leaf and pest) with **image previews** made by `URL.createObjectURL`. The object URL is revoked in a `useEffect` cleanup to avoid leaking memory.
2. `fileToBase64` wraps `FileReader.readAsDataURL` in a Promise and strips the `data:...;base64,` prefix.
3. `useMutation(classifyDisease)` sends the images plus the current UI language, so Gemini answers in Hindi or Punjabi if needed.
4. Result cards show the disease and pest analyses, a line with the **vision model's prediction and confidence**, and a safety disclaimer.

**Why base64 instead of multipart/form-data?** One JSON body, easy for Pydantic to validate. **Trade-off:** base64 is about **33% larger** (4 characters for every 3 bytes). The server caps uploads at 8 MB. For production, `multipart/form-data` with `UploadFile` would be more efficient.

### 2.13 AgriBot (ChatBot.tsx)
- A floating button that opens a full-screen chat. It has suggestion chips, a "thinking…" indicator, and a clear-chat button.
- **History:** the last 50 messages are saved in `localStorage` (loaded with lazy `useState(() => ...)`). The **last 10 turns** are sent to `/chat`, so the bot understands follow-ups ("and when should I water it?").
- **Enter sends, Shift+Enter adds a new line**, and the textarea grows automatically.
- **Voice, step by step:**
  1. `getUserMedia({audio:true})` → `MediaRecorder` records (WebM/Opus in Chrome, Ogg in Firefox).
  2. **Problem:** Google speech recognition (via the SpeechRecognition library) only accepts **WAV/AIFF/FLAC**, so a WebM blob would fail.
  3. **Fix (`lib/wav.ts`):** `AudioContext.decodeAudioData` decodes the blob, an `OfflineAudioContext` resamples it to **16 kHz mono**, and I write the 44-byte **RIFF/WAVE header** plus 16-bit PCM samples by hand with a `DataView`.
  4. `POST /voice/process` returns `{transcript, answer, audio_url}`.
  5. The chat shows the transcript as the user's message and the answer as the bot's, with a ▶ button to play the gTTS MP3.
  6. `stream.getTracks().forEach(t => t.stop())` releases the microphone.
- **Photo in chat:** an image runs through `classifyDisease`, and a summary is posted as a bot message.
- **Why no autoplay?** Browsers block audio that isn't started by a user gesture, and replaying old messages' audio on page load would be annoying, so audio plays on click.

---

## PART 3: The AI / Python side, step by step

> Sections 3.1–3.4 explain the **original hackathon prototypes** (now in `backend/prototypes/`). They're good to know because they show how the idea evolved. Sections 3.5 onwards explain the **production backend** in `backend/app/`, which is what the website actually calls.

### 3.1 Disease classifier (`disease_classifier.py`)
```python
image_processor = ViTImageProcessor.from_pretrained('wambugu71/crop_leaf_diseases_vit')
model = ViTForImageClassification.from_pretrained('wambugu1738/crop_leaf_diseases_vit', ignore_mismatched_sizes=True)

inputs  = image_processor(images=image, return_tensors="pt")   # resize, normalize → PyTorch tensor
outputs = model(**inputs)
idx     = outputs.logits.argmax(-1).item()                      # highest score wins
label   = model.config.id2label[idx]                            # e.g. "Corn___Common_Rust"
```

**What is a Vision Transformer (ViT)?** (likely question)
1. The image (224×224) is cut into **16×16 patches**, giving 196 patches.
2. Each patch is flattened and turned into a vector (a **patch embedding**), and a **position embedding** is added so the model knows where each patch was.
3. A special **[CLS] token** is added at the front.
4. **Transformer encoder layers** apply **self-attention**: every patch "looks at" every other patch to understand context. For example, brown spots plus yellow edges together suggest rust.
5. The [CLS] token's final vector goes to a **classification head**, which outputs **logits** (one score per disease).
6. `argmax` picks the highest score. Applying `softmax` first would turn the scores into probabilities.

**ViT vs CNN:** a CNN looks at **local** features first (edges, then shapes) through convolution. A ViT uses **global attention from the very first layer**. ViTs need more data, which is why we use a **pre-trained, fine-tuned** model (**transfer learning**) instead of training from scratch.

**`ignore_mismatched_sizes=True`** loads the weights even if the classifier head's size differs from the config. That's useful when the number of classes changed between checkpoints.

**Process improvement to mention:** the processor and model are loaded from two slightly different repo names (`wambugu71` vs `wambugu1738`). In production I'd pin **one** repo and a **specific revision** for reproducibility.

### 3.2 Gemini disease + pest analysis (`chatbot.py`)
```python
class Output(BaseModel):
    Disease: str
    analysis: list[str]
    Pest: str
    Analysis: list[str]

model  = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0.1)
parser = PydanticOutputParser(pydantic_object=Output)
chain  = model | parser          # LCEL: output of model is piped into parser
result = chain.invoke([message])
```

**Step by step:**
1. The ViT predicts the disease from the leaf image.
2. The pest image is read and **base64-encoded**.
3. A **multimodal** `HumanMessage` is built with two content parts:
   - **text:** "The plant has this disease: X… give 2 bullet points of 15 words… in Hindi written in English letters… JSON schema: {format instructions}"
   - **image_url:** `data:image/jpeg;base64,...`
4. `parser.get_format_instructions()` inserts the JSON schema into the prompt automatically.
5. `model | parser` is **LCEL (LangChain Expression Language)**. The pipe operator chains steps like a Unix pipe.
6. The parser **validates** the output against the Pydantic model. If Gemini returns broken JSON, it raises an error instead of passing garbage to the UI.

**Key concepts to explain:**
- **Temperature 0.1:** low randomness gives consistent, factual answers. A higher temperature is more creative and less reliable.
- **Why Hinglish output?** Many farmers speak Hindi but type and read in Roman letters on phones.
- **Why combine ViT and an LLM?** The ViT is a **specialist**: accurate on its trained classes, but it can only output labels. Gemini is a **generalist**: it can identify pests it was never specifically trained on and write advice. Together you get **accuracy plus explanation**.

### 3.3 Fertilizer engine (`fertilizer_guidance.py`): the strongest talking point

**Design principle: "The LLM explains, math decides."** LLMs are bad at reliable arithmetic and can hallucinate numbers. Wrong fertilizer amounts cost farmers money, so the numbers come from a formula and the LLM only writes the explanation.

**Step 1: Load the knowledge base**
- `Fertilizer_recommendation.csv` has 99 rows with columns: Temperature, Humidity, Moisture, Soil Type (Black / Clayey / Loamy / Red / Sandy), Crop Type (11 crops), Nitrogen, Potassium, Phosphorous, and Fertilizer Name (Urea, DAP, 14-35-14, 28-28, 17-17-17, 20-20, 10-26-26).
- Each row becomes text: `"Temparature: 26 | Humidity: 52 | ... | Fertilizer Name: Urea"`, wrapped in a LangChain `Document`.

**Step 2: Embeddings + ChromaDB (the "R" in RAG)**
- An **embedding** turns text into a vector of numbers so that **similar meaning gives nearby vectors**.
- `GoogleGenerativeAIEmbeddings("models/gemini-embedding-001")` embeds every row.
- `Chroma.from_documents(..., persist_directory="./chroma_gemini_db")` stores the vectors on disk.
- At query time, the farmer's situation is embedded too, and Chroma finds the **nearest rows** by similarity (usually **cosine similarity**).

**Step 3: Deterministic solver**

| Constant | Value | Meaning |
|---|---|---|
| Wheat needs | N 120, P 40, K 30 kg/ha | crop requirement |
| Maize needs | N 150, P 50, K 40 kg/ha | |
| Recovery efficiency | N 0.5, P 0.75, K 0.7 | only part of applied fertilizer reaches the plant (the rest leaches or evaporates) |
| Urea | 46% N | |
| DAP | 46% P₂O₅ + 18% N | |
| P → P₂O₅ | ÷ 0.4364 | fertilizer labels state phosphorus as an oxide |

```text
deficiency = max(0, requirement − soil)        # never negative
need       = deficiency / efficiency           # compensate for losses
P2O5       = P_need / 0.4364
DAP        = P2O5 / 0.46
N_from_DAP = DAP × 0.18                        # avoid double-counting N!
Urea       = (N_need − N_from_DAP) / 0.46
× area_ha
```

**Worked example (say this out loud in the interview):** 1 ha of wheat, soil N = 50 and P = 20:
- N need = (120 − 50) / 0.5 = **140 kg**
- P need = (40 − 20) / 0.75 = **26.67 kg** → P₂O₅ = **61.1 kg** → DAP = **132.8 kg**
- DAP already gives 132.8 × 0.18 = **23.9 kg N**
- Urea = (140 − 23.9) / 0.46 = **252.4 kg**

**Why calculate DAP first?** DAP supplies **both** P and N, and it's the only P source in the model. So you fix P with DAP first, subtract the N it already provides, and fill the remaining N with Urea. That avoids over-applying nitrogen.

**Step 4: Prompt construction (`build_prompt`)**
- System instruction: *"Use only the numeric fertilizer amounts given in solver_output."*
- User context, the top retrieved docs (each truncated to 400 characters to save tokens), and the solver output marked *"do not alter numbers"*.
- It asks for (1) a short advisory, (2) a split-application schedule, and (3) safety tips.
- **This is prompt engineering with grounding.**

**Step 5:** `chat.invoke(prompt)` → print the advisory plus the exact numeric table.

**Things to improve (shows depth):**
- **Bug found and fixed:** `chroma.as_retriever(...)` created a retriever object but never **called** it, so no retrieved documents ever reached the prompt. In other words, the "RAG" wasn't retrieving anything. The fix is `chroma.similarity_search(query_text, k=4)`. In the new backend, retrieval also has a fallback (see 3.6).
- The embeddings are rebuilt on every run. A better approach is to load the persisted DB if it already exists.
- `LLM_MODEL = "gemini-1.5-flash"` is outdated and could be upgraded to 2.5 Flash like the other script.
- K (potassium) is computed but not converted to MOP (Muriate of Potash, 60% K₂O).
- Only wheat and maize have requirement data.

### 3.4 Voice pipeline (`Audior.ipynb`)
```text
record_speech()  → speech_recognition + Microphone, adjust_for_ambient_noise, recognize_google()
detect language  → langdetect.detect(text) → 'hi' / 'pa' / 'en' (default en)
translate        → GoogleTranslator(source='auto', target='en')
answer           → (placeholder: will be the RAG/LLM answer)
translate back   → GoogleTranslator(source='en', target=detected_lang)
speak            → gTTS → temp .mp3 → pygame.mixer plays it → delete file
```
- **Why translate to English in the middle?** The knowledge base and the LLM prompts are in English. Translating in and out (a **pivot language**) means one knowledge base serves all languages.
- **Version 1** asked the user to choose a language. **Versions 2 and 3** auto-detect it, which is better for low-literacy users.
- **Weakness:** `langdetect` is unreliable on short text, and Punjabi is often confused with Hindi. A fix is to use the UI language as the hint, or Google Cloud Speech's alternative-language-codes feature.

### 3.5 The FastAPI backend: overall design

```
backend/app/
├── main.py      routes, CORS, error handlers, /audio static files
├── config.py    one frozen Settings dataclass read from env / .env
├── llm.py       cached Gemini chat + embedding factories, require_llm()
└── services/    fertilizer.py, crop.py, disease.py, chat.py, voice.py
```

- **Thin routes, fat services.** Each route just validates input (Pydantic) and calls a service function. The services have no FastAPI imports, so they're easy to unit-test.
- **Blocking work off the event loop.** Gemini calls, ViT inference and gTTS are blocking, so routes run them through `run_in_threadpool`. That way one slow request doesn't freeze the server for everyone.
- **Error mapping in one place:**
  - `ValueError` → **422**, with a readable message (e.g. "Unsupported crop")
  - `ServiceUnavailableError` → **503**, with a message saying what to configure
  - The frontend turns both into translated alerts.
- **Graceful degradation.** `GOOGLE_API_KEY` is optional. Without it, fertilizer and crop advice still work (pure math), disease detection uses the offline ViT, and chat/voice return a clear 503. `/health` reports `llm_enabled` and `vit_available`.
- **Config via environment.** `GOOGLE_API_KEY`, `GEMINI_MODEL`, `ENABLE_VIT`, `VIT_MIN_CONFIDENCE`, `ALLOWED_ORIGINS`, `MAX_UPLOAD_MB` and so on. Secrets live in `backend/.env`, which is git-ignored, with a documented `.env.example`.
- **CORS** (likely question): the browser blocks JavaScript on `localhost:8080` from reading responses from `localhost:8000` (a different port is a different origin) unless the server sends `Access-Control-Allow-Origin`. `CORSMiddleware` allows only the configured frontend origins. A JSON POST triggers a **preflight `OPTIONS`** request first.
- **Why FastAPI?** Automatic validation with Pydantic, auto-generated **Swagger docs at `/docs`**, async support, and speed.

### 3.6 Fertilizer service (`services/fertilizer.py`)
- The solver from 3.3, cleaned up:
  - 11 crops in `CROP_NUTRIENT_REQ`, with aliases ("rice" → paddy, "groundnut" → ground nuts)
  - **MOP for potassium** added (K → K₂O ÷ 0.8301 → MOP ÷ 0.60)
  - **rounding only at the very end** (the earlier version rounded per-hectare values and then multiplied by the area, so errors compounded)
- **Retrieval with fallback:** with a key, it uses Chroma + Gemini embeddings. The vector store is built once and cached, with `retrieval: "vector"`. Without a key, it uses a local **scaled Euclidean nearest-neighbour** search over the CSV, with each feature divided by its range and a penalty for a different crop or soil (`retrieval: "nearest_neighbour"`). The "similar farms" table therefore always has evidence.
- **Prompt grounding:** Gemini gets the solver's exact numbers, the retrieved cases and the instruction *"Never change these quantities"*, plus a language instruction (e.g. "Write in Hindi using Devanagari script").

### 3.7 Crop scoring (`services/crop.py`)
- Each crop has a profile: seasons, temperature range, pH range, suitable soils, and water need.
- Score out of 100: temperature 30 + pH 25 + soil 25 (10 if unsuitable) + water 10 (soil moisture + humidity) + nutrients 10.
- **Graded, not all-or-nothing.** The first version gave full points anywhere inside a range, so wheat, barley, mustard and pulses all tied at 100. Now a value at the **centre** of the ideal range gets full points, one at the **edge** gets 70%, and the points fall linearly to 0 outside the range. Ties break on which crop's ideal temperature is centred closest to today's.
- **Why not an ML model here?** There's no labelled "best crop" dataset for these inputs, and a transparent rule-based score can be **explained** to a farmer and to an extension officer. It's also easy to tune with agronomist feedback. Mentioning this trade-off shows good judgement.

### 3.8 Disease service (`services/disease.py`)
1. `decode_image` accepts raw base64 or a data URL, enforces the size limit, and checks with Pillow that the data really is an image (422 otherwise).
2. **ViT**, loaded lazily once behind a lock (thread-safe), runs on CPU and returns the top-3 softmax predictions.
3. **Confidence gate.** The model knows only 13 classes (corn, potato, rice and wheat diseases, healthy leaves, and `Invalid`), and **a classifier always picks *something***. On our sample apple-leaf photo it said "Potato Early Blight" with only 27% confidence. So below `VIT_MIN_CONFIDENCE` (0.5), or for the `Invalid` class, the result is reported as **"Uncertain"**, and Gemini is told to ignore the hint.
4. **Gemini** gets both images and the hint, and `with_structured_output(GeminiReport)` forces the reply into a Pydantic schema (`disease`, `disease_analysis[]`, `pest_detected`, `pest_analysis[]`).
5. `source` tells the UI which path ran: `vit+gemini`, `gemini` or `vit`.

### 3.9 Chat and voice (`services/chat.py`, `services/voice.py`)
- **Chat:** a system prompt makes AgriBot a careful Indian agronomy assistant. It must give safe, label-approved doses, suggest the local **KVK** or the **Kisan Call Centre (1800-180-1551)** when unsure, and point to the app's own tools. The last 10 turns are sent as LangChain `HumanMessage`/`AIMessage` objects.
- **Voice:**
  1. Check that the upload really is WAV (the `RIFF....WAVE` magic bytes).
  2. Transcribe with Google speech recognition in `en-IN`, `hi-IN` or `pa-IN`, falling back to Gemini audio transcription.
  3. Answer the text with the chat service.
  4. Turn the answer into speech with **gTTS**, saved under `static/audio/` with a random name. Files older than 1 hour are cleaned up.
  5. Return `audio_url`.

### 3.10 Testing strategy (`backend/tests/`, 31 tests)
- **Pure-function tests:**
  - the worked fertilizer example
  - area scaling
  - "DAP nitrogen isn't double-counted"
  - pH categories
  - the schedule sums to the total
  - crop ranking scenarios (cool rabi loam → wheat; wet kharif clay → paddy; hot dry sandy → millets)
- **API tests with `TestClient`:** validation 422s, 503s when AI isn't configured, CORS headers, and the health endpoint.
- **Gemini paths without Gemini:** a `FakeModel` replaces the LLM via `monkeypatch`, records every prompt, and returns canned replies. The tests then check, for example, that the fertilizer prompt contains "DAP 132.8 kg" and "Gurmukhi", and that the chat sends system + history + question in order. They run in under a second with no key and no network, so they are cheap to run in CI.

---

## PART 4: Full data flow (draw this on a whiteboard)

```text
[Farmer's phone]  selects Hindi → i18next swaps all text (no reload)
   │ fills soil card values: wheat, 2.5 ha, N50 P20 K30, pH 6.8
   ▼
[React Fertilizer page]  browser validation → useMutation
   │ POST /fertilizer/recommend  {crop, area_ha, ..., language:"hi"}
   ▼
[FastAPI :8000]  CORS allows :8080 → Pydantic validates (422 if bad)
   │ solver: deficiency → ÷ efficiency → oxide → product
   │         DAP 132.8, Urea 252.4, MOP 0 kg/ha  × 2.5 ha
   │ retriever: Chroma vector search (or k-NN fallback) → 3 similar farms
   │ Gemini (optional): "explain these fixed numbers in Hindi"
   ▼
[JSON response] → React renders the report cards, chips, schedule, evidence
```

Voice version: **mic → WebM → WAV (browser) → /voice/process → speech-to-text → chat → gTTS → MP3 → ▶ play.**

---

## PART 5: Interview questions and answers

### 🟢 Basic

**Q: What is React and why use it?**
A JavaScript library for building UIs from **components**. It uses a **virtual DOM**: on a state change it computes the minimal set of real DOM updates (reconciliation). Reusable components such as `Navigation` and `Footer` are shared across all pages.

**Q: What is TypeScript's benefit here?**
It catches errors at compile time. For example, the `FormData` interface guarantees `handleInputChange('nitrogen', …)` only accepts real field names (`keyof FormData`). The `Message` type makes `sender` either `'user'` or `'bot'` and nothing else.

**Q: What is Vite?**
A build tool. In development it serves **native ES modules** without bundling, so startup is instant and **HMR** (hot module replacement) is fast. For production it bundles with **Rollup**. We use the **SWC** plugin (a Rust-based compiler), which is faster than Babel.

**Q: useState vs useEffect?**
`useState` stores data that, when changed, re-renders the component. `useEffect` runs **side effects** after render: event listeners, localStorage, timers. The dependency array controls when it runs: `[]` means once on mount, and `[messages]` means whenever messages change.

**Q: What's a controlled component?**
An input whose value lives in React state (`value={formData.pH}` + `onChange`). React is the single source of truth, which makes validation and reset easy.

**Q: Why `e.preventDefault()` on submit?**
A form submit normally reloads the page. In an SPA we handle it in JavaScript instead.

**Q: What is localStorage used for?**
1. The chosen language. 2. Chat history. It's synchronous, string-only (hence `JSON.stringify`/`parse`), about 5 MB per origin, and persists until it's cleared.

### 🟡 Intermediate

**Q: How does language switching work without reloading?**
See 2.5: the `useTranslation` hook subscribes to i18next; `changeLanguage` emits an event, every component using `t()` re-renders, and the choice is saved to localStorage.

**Q: How would you add a 4th language, for example Marathi?**
Create `mr.json` with the same keys, register it in `resources` in `i18n.ts`, and add `{code:'mr', name:'मराठी'}` to `LanguageSelector`. No component code changes are needed, which is the benefit of key-based i18n.

**Q: Why IntersectionObserver instead of onScroll?**
A scroll listener fires dozens of times per second on the main thread and forces layout calculations. IntersectionObserver is browser-optimized and only fires when the visibility threshold is crossed.

**Q: Why is a cleanup function returned in useEffect?**
To remove listeners or disconnect observers when the component unmounts. That prevents memory leaks and "setState on unmounted component" bugs.

**Q: How does the CSV download work with no server?**
Build a CSV string → wrap it in a `Blob` → `URL.createObjectURL(blob)` gives a temporary URL → create an `<a download="file.csv">` → `.click()` → remove the element.

**Q: Explain base64. Why did you use it?**
It encodes binary data as text using 64 safe characters, so images can travel inside JSON. The cost is about 33% larger payloads.

**Q: What is CORS?**
See 3.5.

**Q: What is shadcn/ui and how is it different from Material UI?**
MUI is an npm dependency you configure. shadcn copies the component **source** into your repo, so you have full control, no version lock-in, and it's styled with Tailwind. It's built on Radix for accessibility.

**Q: What is React Query doing here?**
It's set up as a provider (caching, retries, loading states for server data), ready for when the forms are connected to the backend. Mentioning that it's prepared for future API calls is honest and shows planning.

### 🔴 Advanced (AI/ML)

**Q: What is RAG and why use it?**
**Retrieval-Augmented Generation**: before asking the LLM, retrieve relevant documents from your own data and put them in the prompt. It **grounds** the answer in real data, reduces hallucination, and lets you update knowledge without retraining. Here, similar soil/crop cases from the CSV are retrieved from ChromaDB.

**Q: What is a vector database? Why Chroma?**
It stores embeddings and finds nearest neighbours quickly (using approximate-nearest-neighbour indexes such as HNSW). Chroma is open-source, runs **locally** with no server, persists to disk, and integrates with LangChain, which makes it ideal for prototypes. At scale you might use Pinecone, Weaviate, Qdrant or pgvector.

**Q: What are embeddings?**
Dense vectors that represent meaning. "Sandy soil, maize, low nitrogen" and "maize in sandy land needing N" end up close together even with different words. Similarity is usually **cosine similarity**, the angle between the vectors.

**Q: Why not let Gemini calculate the fertilizer quantity?**
LLMs predict tokens. They don't execute math reliably and can produce confident wrong numbers. For anything costly or safety-relevant, use **deterministic code for the numbers** and the **LLM for language**. That makes the system **auditable**: you can verify the formula. This is the most important design decision in the project.

**Q: How do you get reliable JSON from an LLM?**
1. Put the schema in the prompt (`get_format_instructions`). 2. Use a low temperature. 3. **Validate** with Pydantic. 4. In production, also use Gemini's native **structured output / `response_schema`** mode or `with_structured_output()`, and retry on a parse failure.

**Q: Explain the ViT architecture.**
See 3.1: patches → embeddings + positions → [CLS] → transformer encoder (self-attention) → head → logits → argmax.

**Q: What's transfer learning?**
Take a model pre-trained on a huge dataset (ImageNet-21k) and **fine-tune** it on a smaller specific dataset (crop leaves). It needs much less data and compute, and gives better accuracy.

**Q: What is temperature in LLMs?**
It scales the logits before softmax. Low (around 0.1) gives a sharp distribution and near-deterministic output; high (around 1+) gives a flatter distribution and more creative output. We use 0.1 for diagnosis and 0.2 for advisory text.

**Q: What is LCEL (`model | parser`)?**
LangChain Expression Language. Every component is a **Runnable** with `.invoke`, `.batch` and `.stream`. The pipe composes them, so `chain.invoke(x)` = `parser.invoke(model.invoke(x))`.

**Q: How would you measure the disease model's accuracy?**
Hold out a **test set** and report accuracy, **per-class precision/recall/F1** and a **confusion matrix** (some diseases look alike). Real field photos differ from lab images (**domain shift**), so also test on farmer-taken phone photos. A confidence threshold can return "not sure, consult an expert" when the softmax probability is low.

**Q: How would you deploy this?**
Frontend: static build (`npm run build`) on Vercel, Netlify or Lovable (the current live demo). Backend: containerize FastAPI with Docker and run it on Cloud Run, Render or an EC2 instance with a GPU if needed. Keep the API key in a secret manager, set the API URL through `VITE_API_URL`, and restrict CORS to the real domain.

**Q: How would you scale it to a million farmers?**
- Cache LLM responses for repeated questions (Redis).
- Load the ViT model once at server startup (not per request) and batch requests; export to ONNX or quantize it for CPU speed.
- Run image inference **on-device** (TensorFlow Lite) for offline villages.
- Put a queue (Celery or Cloud Tasks) in front of slow LLM calls, plus a CDN for the frontend.
- Rate-limit by user to control Gemini costs.

**Q: Security concerns?**
- **Never expose `GOOGLE_API_KEY` in the frontend.** The LLM is called only from the backend. (Note: `.env` is in `.gitignore`.)
- Validate upload size and type on the server.
- Restrict CORS origins and add rate limiting.
- iframe `sandbox` limits what the embedded site can do.
- React escapes output by default, which prevents XSS.

### 🛠️ Questions about the backend

> You worked on the frontend and on research & pitch, not the backend. Answer these as "our backend" / "the team's design". Understanding them still matters, because the frontend depends on every one of these decisions.

**Q: Why not let the LLM calculate the fertilizer amounts directly?**
LLMs predict text. They don't compute, so they can produce plausible but wrong numbers, and a wrong dose costs money and damages soil. The solver is deterministic, unit-tested and auditable. The LLM gets the final numbers and is told never to change them, and its only job is the explanation and the language.

**Q: What happens if Gemini is down or there's no API key?**
Everything that doesn't need an LLM still works: fertilizer math, crop scores, k-NN retrieval and the offline ViT. Advisory fields come back as `null` with `advisory_source: "none"`, and the UI says why. Chat and voice return a 503 with a clear message, which the UI translates. Wrapping Gemini calls in try/except also means one failed LLM call can't break the core report.

**Q: How do you stop the image classifier from giving confident wrong answers?**
A softmax classifier always distributes probability over its known classes, so an apple leaf still gets labelled as some corn, potato, rice or wheat disease. The backend adds a confidence threshold (configurable, 0.5 by default) and treats the model's `Invalid` class as unknown too. Below the threshold the app says "Uncertain, retake the photo or ask your KVK" and tells Gemini to ignore the hint. Better long-term fixes are out-of-distribution detection and training on more crops.

**Q: Why did you convert audio to WAV in the browser instead of on the server?**
The speech library needs WAV, and converting WebM on the server would require ffmpeg, a heavy system dependency that is painful on Windows and in containers. The Web Audio API can already decode any format the browser recorded, so the client resamples to 16 kHz mono (all that speech recognition needs) and writes a 44-byte WAV header. That also makes the upload smaller than 44.1 kHz stereo.

**Q: How do you test code that calls an LLM?**
By injecting a fake. Services get the model from a `chat_model()` factory, and tests `monkeypatch` that factory to return a `FakeModel` that records prompts and returns fixed replies. The tests then assert on **what we send** (the numbers are in the prompt, the language instruction is right, the history is in order) and on how we handle the reply. Real-model quality is a separate concern for evaluation, not for unit tests.

**Q: Why are blocking calls wrapped in `run_in_threadpool`?**
FastAPI's `async def` routes run on a single event loop. A blocking call (PyTorch inference, an HTTP call through a sync SDK, gTTS) inside one would freeze every other request. `run_in_threadpool` moves the work to a worker thread, so the loop stays responsive.

**Q: How would you deploy it?**
- **Frontend:** static build (`npm run build`) on Vercel or Netlify, with `VITE_API_URL` pointing to the API.
- **Backend:** a Docker image on Cloud Run or Render with `GOOGLE_API_KEY` as a secret, `ALLOWED_ORIGINS` set to the frontend domain, and the ViT weights baked into the image to avoid a cold-start download.
- **Audio storage:** move it to object storage (GCS or S3) with a lifecycle rule instead of local disk.

### 🧩 Behavioural / project questions

**Q: What was the hardest part?**
Suggested answer: "Making the fertilizer advice trustworthy. The first idea was to ask the LLM for quantities, but the numbers were inconsistent between runs. So we separated concerns: a deterministic solver for kg values and the LLM only for the explanation, grounded with RAG. It also taught us about nutrient chemistry, like converting P to P₂O₅ and not double-counting the nitrogen in DAP."

**Q: What did you fix or improve after the hackathon?**
Good story (say "we", since this was team work): "The hackathon version had the pieces but they weren't connected. We:
1. Wrote a FastAPI backend from scratch, because only a compiled `.pyc` was ever committed.
2. Wired every page to it through a typed API client.
3. Fixed a RAG bug where retrieved documents never reached the prompt.
4. Fixed nitrogen double-counting and the rounding order in the solver, and added potash (MOP).
5. Added a confidence gate so the image model says 'Uncertain' instead of guessing.
6. Converted browser audio to WAV so voice actually works.
7. Replaced `<a>` with `<Link>` to stop full page reloads, and fixed the blank language label.
8. Removed a committed `venv/` and moved secrets to a git-ignored `.env`.
9. Added 31 tests."

**Q: What would you improve next?**
1. Integrate the team's EfficientNetB3 pest model as its own endpoint.
2. Add weather-API prefill and alerts.
3. Make it a PWA with offline caching, plus an on-device TF-Lite leaf model.
4. Add an SMS/IVR fallback for feature phones.
5. Use multipart uploads instead of base64, and add Docker + CI.
6. Run a field evaluation with real farmers and KVK experts.

**Q: Why these features?**
They follow the farming cycle: **what to grow** (crop advisory) → **how to feed it** (fertilizer) → **how to protect it** (disease and pests) → **where and when to sell** (market price).

**Q: What did you learn?**
Full-stack integration (React ↔ FastAPI), i18n, multimodal LLMs, RAG with vector databases, structured LLM output, and above all **when not to trust an LLM**.

---

## PART 6: Know your numbers (quick facts)

| Fact | Value |
|---|---|
| Hackathon / team | Smart India Hackathon 2025, Team SynerPheonix |
| Languages | 3 (English, Hindi, Punjabi), 320+ translation keys each |
| Pages / routes | 5 + 404 |
| API endpoints | 7 (`/health`, `/fertilizer/crops`, `/fertilizer/recommend`, `/crop/recommend`, `/classify-disease`, `/chat`, `/voice/process`) |
| Backend tests | 31 (run offline in under 1 s) |
| Fertilizer dataset | 99 rows, 11 crops, 5 soil types, 7 fertilizer types |
| Crops supported (solver) | 11 |
| LLM | Gemini 2.5 Flash (via LangChain) |
| Embedding model | gemini-embedding-001 |
| Vision model | ViT `wambugu71/crop_leaf_diseases_vit`, 13 classes (corn, potato, rice, wheat) |
| ViT confidence threshold | 0.5 (configurable) |
| Worked example | 1 ha wheat, N50 P20 K30 → DAP 132.8 kg, Urea 252.4 kg, MOP 0 |
| Voice audio format | 16 kHz mono 16-bit PCM WAV |
| Ports | 8080 (frontend), 8000 (backend) |
| Impact claimed in the proposal | +12–20% yield, −10% input cost, 5–15% higher income |
| Team's pest model (roadmap) | EfficientNetB3 transfer learning, ~96% reported accuracy |

---

## PART 7: Honesty checklist (important)

Interviewers often open the GitHub repo while you talk. Be accurate:

| Feature | Real status |
|---|---|
| UI, routing, 3 languages, responsive design | ✅ Working |
| Fertilizer calculator (solver + retrieval + AI advice) | ✅ Working end to end; AI text needs a Gemini key |
| Crop advisory (scoring + AI explanation) | ✅ Working; it's a rule-based scoring model, not a trained ML model |
| Plant disease (ViT + Gemini) | ✅ Working; the offline ViT knows only 4 crops, and Gemini handles the rest |
| AgriBot text, voice and photo | ✅ Working with a Gemini key |
| Market prices | ✅ Embedded CEDA Agmarknet dashboard (not our own data pipeline) |
| EfficientNetB3 pest model (96%) | ⏳ Reported by the team in the SIH proposal; weights and code aren't in this repo |
| Weather alerts, offline/TinyML, SMS/IVR, satellite/IoT | ⏳ Roadmap from the proposal, not built |

A safe way to phrase it: **"The web app and the API are complete and tested; the fertilizer and crop engines are deterministic and explainable, and the AI features degrade gracefully. The next milestones from our SIH proposal are the dedicated pest model, weather alerts and offline support."**

Also be clear about **which parts you personally built**: the frontend, plus research and the pitch. That is the first thing a good interviewer will probe. Never claim the backend, the solver or the ML models as your own code.
