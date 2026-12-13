import os
import math
import pandas as pd
from dotenv import load_dotenv

# LangChain / Google Gemini imports
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_chroma import Chroma
from langchain_core.documents import Document

# Basic utilities
from typing import Dict, Tuple, List

# Load environment variables
load_dotenv()
API_KEY = os.environ.get("GOOGLE_API_KEY")

# 1) Load CSV and build docs
CSV_PATH = "data/Fertilizer_recommendation.csv"  # run from the backend/ folder

df = pd.read_csv(CSV_PATH)
print("Loaded CSV shape:", df.shape)

def row_to_text(r: pd.Series) -> str:
    """
    Convert a row to a single text blob for the KB.
    Column names like: temperature, humidity, moisture, soil_type, crop_type, N, P, K, notes
    Adjust based on your CSV columns.
    """
    keys = r.index.tolist()
    parts = []
    for k in keys:
        val = r[k]
        parts.append(f"{k}: {val}")
    return " | ".join(parts)

docs: List[Document] = []
for idx, row in df.iterrows():
    txt = row_to_text(row)
    metadata = {"row_index": int(idx)}
    docs.append(Document(page_content=txt, metadata=metadata))

print(f"Prepared {len(docs)} documents for the vector store.")

# ---------------------------------------
# 2) Create embeddings + Chroma vector DB
# ---------------------------------------
# Use a Gemini embedding model name. LangChain Google integration accepts model string.
# Common stable option: "models/gemini-embedding-001" or "gemini-embedding-001". If one fails, try the other.
EMBED_MODEL = "models/gemini-embedding-001"

embeddings = GoogleGenerativeAIEmbeddings(model=EMBED_MODEL, google_api_key=API_KEY)

# Create (or load) a Chroma DB in a local directory called 'chroma_gemini_db'
persist_directory = "./chroma_gemini_db"
chroma = Chroma.from_documents(documents=docs, embedding=embeddings, persist_directory=persist_directory)
print(f"Chroma persisted at: {persist_directory}")

# 3) Deterministic fertilizer solver
# This solver uses simple agronomic logic:
#  - compute deficiency = req - avail
#  - apply recovery efficiency
#  - supply P via DAP (46% P2O5 and 18% N)
#  - supply remaining N via Urea (46% N)
#  - ensures no double-counting of N from DAP

# Example crop nutrient requirement table (kg element per ha).
# Replace/extend with accurate values or load from a canonical KB later.
CROP_NUTRIENT_REQ = {
    "wheat": {"N": 120.0, "P": 40.0, "K": 30.0},
    "maize": {"N": 150.0, "P": 50.0, "K": 40.0},
    # add more crops as needed...
}

# recovery efficiencies (configurable)
RE = {"N": 0.5, "P": 0.75, "K": 0.7}

# fertilizer properties (elemental)
# Urea: 46% N
# DAP: 46% P2O5 (~0.4364 factor to get elemental P), contains ~18% N
FERT = {
    "urea": {"N_pct": 0.46},
    "DAP": {"P2O5_pct": 0.46, "N_pct": 0.18}
}

def elementalP_from_P2O5(p2o5_kg: float) -> float:
    # 1 kg P2O5 = 0.4364 kg P
    return p2o5_kg * 0.4364

def P_to_P2O5(p_elemental_kg: float) -> float:
    # P2O5 = P / 0.4364
    return p_elemental_kg / 0.4364

def compute_fertilizer_recommendation(
    crop: str,
    area_ha: float,
    soil_vals: Dict[str, float],  # expects {'N':kg/ha, 'P':kg/ha, 'K':kg/ha}
    RE_factors: Dict[str,float] = RE
) -> Dict[str, float]:
    """
    Returns fertilizer kg for given area (per area_ha).
    Approach:
      - Get crop req per ha
      - deficiency = max(0, req - avail)
      - elemental_needed = deficiency / RE
      - Convert P elemental to P2O5 and allocate using DAP (so DAP supplies P & some N)
      - Remaining N supplied by urea
    """
    crop_lower = crop.lower()
    if crop_lower not in CROP_NUTRIENT_REQ:
        raise ValueError(f"Crop '{crop}' not in nutrient table. Add it to CROP_NUTRIENT_REQ.")

    req = CROP_NUTRIENT_REQ[crop_lower]
    # Ensure keys exist in soil_vals (default 0)
    avail_N = float(soil_vals.get("N", 0.0))
    avail_P = float(soil_vals.get("P", 0.0))
    avail_K = float(soil_vals.get("K", 0.0))

    # Step 1: deficiencies (per ha)
    def_N = max(0.0, req["N"] - avail_N)
    def_P = max(0.0, req["P"] - avail_P)
    def_K = max(0.0, req["K"] - avail_K)

    # Step 2: adjust for recovery efficiency
    need_elem_N = def_N / RE_factors["N"] if def_N>0 else 0.0
    need_elem_P = def_P / RE_factors["P"] if def_P>0 else 0.0
    need_elem_K = def_K / RE_factors["K"] if def_K>0 else 0.0

    # Step 3: P -> P2O5 and compute DAP mass per ha
    p2o5_needed = P_to_P2O5(need_elem_P)  # kg P2O5/ha
    dap_kg_per_ha = p2o5_needed / FERT["DAP"]["P2O5_pct"] if p2o5_needed>0 else 0.0

    # Step 4: N contributed by DAP
    n_from_dap_elemental = dap_kg_per_ha * FERT["DAP"]["N_pct"]  # elemental N per ha from DAP

    # Step 5: Remaining elemental N to provide (after DAP)
    remaining_elem_N = max(0.0, need_elem_N - n_from_dap_elemental)

    # Step 6: Urea mass per ha
    urea_kg_per_ha = remaining_elem_N / FERT["urea"]["N_pct"] if remaining_elem_N>0 else 0.0

    # Step 7: K fertilizer — if need_elem_K > 0 choose MOP (example 60% K2O -> conversion if needed).
    # Here we leave K recommendation as elemental K needed (you can convert to MOP if you want).
    result_per_ha = {
        "dap_kg_per_ha": round(dap_kg_per_ha, 2),
        "urea_kg_per_ha": round(urea_kg_per_ha, 2),
        "need_elem_N_kg_per_ha": round(need_elem_N, 2),
        "need_elem_P_kg_per_ha": round(need_elem_P, 2),
        "need_elem_K_kg_per_ha": round(need_elem_K, 2),
    }

    # Scale to user area
    scale = area_ha
    result = {k: round(v * scale, 2) for k, v in result_per_ha.items()}
    return result

# --------------------------
# 4) Retriever + LLM wrapper
# --------------------------
# Create Chat model (Gemini) via LangChain wrapper
LLM_MODEL = "gemini-1.5-flash"  # choose available/free model; you can change as needed
chat = ChatGoogleGenerativeAI(model=LLM_MODEL, google_api_key=API_KEY, temperature=0.2)

def build_prompt(user_inputs: Dict, retrieved_docs: List[Document], solver_output: Dict) -> str:
    """
    Build a prompt that:
     - system prompt
     - provides context (user inputs)
     - includes retrieved doc snippets
     - includes deterministic numeric outputs (solver_output)
     - asks for a short farmer-friendly advisory in simple language
    """
    lines = []
    lines.append("You are an agricultural assistant. Use only the numeric fertilizer amounts given in 'solver_output'.")
    lines.append("Provide a concise advisory (2-4 short sentences) and a 3-step application schedule. Keep language simple and actionable.")
    lines.append("")
    lines.append("=== USER CONTEXT ===")
    for k, v in user_inputs.items():
        lines.append(f"{k}: {v}")
    lines.append("")
    lines.append("=== TOP RELATED EXAMPLES / DOCS ===")
    for i, d in enumerate(retrieved_docs):
        snippet = d.page_content
        # keep snippet short
        lines.append(f"Doc {i+1}: {snippet[:400]}...")
    lines.append("")
    lines.append("=== DETERMINISTIC SOLVER OUTPUT (do not alter numbers) ===")
    for k, v in solver_output.items():
        lines.append(f"{k}: {v}")
    lines.append("")
    lines.append("Now produce:")
    lines.append("1) A short advisory in simple language (1-3 sentences).")
    lines.append("2) An application schedule (how to split the DAP and urea, timing).")
    lines.append("3) Any safety tips or recommendations (lab test if low confidence).")
    return "\n".join(lines)

# --------------------------
# 5) Interactive / demo code
# --------------------------
def user_input():

    crop = input("Crop (e.g., wheat): ").strip().lower()
    area_m2 = float(input("Area in square meters (e.g., 1000): ").strip())
    area_ha = area_m2 / 10000.0
    temp = input("Temperature (°C) [optional]: ").strip()
    humidity = input("Humidity (%) [optional]: ").strip()
    moisture = input("Moisture (%) [optional]: ").strip()
    soil_type = input("Soil type (e.g., loam): ").strip()
    # Soil N/P/K in kg/ha (if user has lab test). If user gives per weight, convert externally.
    N = float(input("Soil available Nitrogen (kg/ha) [enter 0 if unknown]: ").strip() or 0.0)
    P = float(input("Soil available Phosphorus (kg/ha) [enter 0 if unknown]: ").strip() or 0.0)
    K = float(input("Soil available Potassium (kg/ha) [enter 0 if unknown]: ").strip() or 0.0)

    user_inputs = {
        "crop": crop,
        "area_ha": area_ha,
        "temperature": temp,
        "humidity": humidity,
        "moisture": moisture,
        "soil_type": soil_type,
        "soil_N_kg_per_ha": N,
        "soil_P_kg_per_ha": P,
        "soil_K_kg_per_ha": K,
    }

    # Build a query text for retrieval
    query_text = f"crop:{crop} soil_type:{soil_type} N:{N} P:{P} K:{K} temp:{temp} humidity:{humidity} moisture:{moisture}"
    # Use Chroma to get top k documents
    # Bug fix: the original built a retriever object but never queried it, so no documents
    # reached the prompt. similarity_search actually runs the vector search.
    docs_retrieved = chroma.similarity_search(query_text, k=4)  # returns list of Documents

    # Compute deterministic recommendation
    solver_output = compute_fertilizer_recommendation(crop=crop, area_ha=area_ha, soil_vals={"N": N, "P": P, "K": K})

    # Build prompt and call chat model
    prompt = build_prompt(user_inputs=user_inputs, retrieved_docs=docs_retrieved, solver_output=solver_output)

    print("\n---- Calling Gemini for user-friendly advisory (the model will NOT compute numbers) ----\n")
    # The ChatGoogleGenerativeAI follows LangChain's chat interface: use chat.generate or chat.predict_messages
    # We'll use a simple textual invocation via .generate or .invoke depending on the LangChain wrapper.
    try:
        # If ChatGoogleGenerativeAI supports a simple .generate() API:
        resp = chat.invoke(prompt)  # some versions use .invoke(); if your version uses .generate(), change accordingly
        answer = resp if isinstance(resp, str) else getattr(resp, "output", str(resp))
    except TypeError:
        # fallback: try predict_messages style
        from langchain_core.messages import HumanMessage
        answer = chat.predict_messages([HumanMessage(content=prompt)]).content

    print("---- ADVISORY ----")
    print(answer)
    print("\n---- NUMERIC RECOMMENDATION (from deterministic solver) ----")
    for k, v in solver_output.items():
        print(f"{k}: {v}")
    print("\n(These numeric values were computed by the deterministic solver; Gemini produced the human-facing text.)")

if __name__ == "__main__":
    user_input()
