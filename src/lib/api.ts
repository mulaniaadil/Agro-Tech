// Typed client for the AgroTech FastAPI backend (backend/app/main.py).
// The base URL comes from VITE_API_URL so the same build works locally and in production.

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

export type SoilType = 'black' | 'clayey' | 'loamy' | 'red' | 'sandy';
export const SOIL_TYPES: SoilType[] = ['black', 'clayey', 'loamy', 'red', 'sandy'];
export type Season = 'kharif' | 'rabi' | 'zaid';

/** Thrown for any non-2xx answer; `status` 0 means the server could not be reached. */
export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError('offline', 0);
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') detail = data.detail;
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) detail = data.detail[0].msg;
    } catch {
      /* body was not JSON */
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

/** Absolute URL for files the backend serves (e.g. generated speech). */
export const backendUrl = (path: string) => `${API_BASE_URL}${path}`;

// ---------- Fertilizer ----------
export interface FertilizerRequest {
  crop: string;
  area_ha: number;
  temperature: number;
  humidity: number;
  moisture: number;
  soil_type: SoilType;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  language: string;
}

export interface NutrientPlan {
  dap_kg: number;
  urea_kg: number;
  mop_kg: number;
  n_need_kg: number;
  p_need_kg: number;
  k_need_kg: number;
}

export interface SimilarCase {
  crop: string;
  soil_type: string;
  temperature: number;
  humidity: number;
  moisture: number;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  fertilizer: string;
}

export type NutrientLevel = 'low' | 'medium' | 'adequate';
export type PhCategory = 'strongly_acidic' | 'acidic' | 'optimal' | 'alkaline' | 'strongly_alkaline';

export interface FertilizerResponse {
  crop: string;
  area_ha: number;
  per_hectare: NutrientPlan;
  total: NutrientPlan;
  deficiency_per_ha: Record<'N' | 'P' | 'K', number>;
  soil_status: Record<'N' | 'P' | 'K', NutrientLevel>;
  ph: { category: PhCategory; advice: string };
  schedule: { stage: 'basal' | 'first_top_dressing' | 'second_top_dressing'; fertilizer: 'DAP' | 'Urea' | 'MOP'; amount_kg: number }[];
  similar_cases: SimilarCase[];
  retrieval: 'vector' | 'nearest_neighbour';
  dataset_suggestion: string | null;
  advisory: string | null;
  advisory_source: 'gemini' | 'none';
}

export const getFertilizerCrops = () => request<string[]>('/fertilizer/crops');
export const recommendFertilizer = (body: FertilizerRequest) =>
  request<FertilizerResponse>('/fertilizer/recommend', body);

// ---------- Crop advisory ----------
export interface CropRequest extends Omit<FertilizerRequest, 'crop'> {
  season: Season;
}

export interface CropFactor {
  name: 'temperature' | 'ph' | 'soil' | 'water' | 'nutrients';
  ok: boolean;
  points: number;
  max_points: number;
  ideal: string;
}

export interface CropScore {
  crop: string;
  score: number;
  factors: CropFactor[];
}

export interface CropResponse {
  season: Season;
  recommendations: CropScore[];
  advisory: string | null;
  advisory_source: 'gemini' | 'none';
}

export const recommendCrop = (body: CropRequest) => request<CropResponse>('/crop/recommend', body);

// ---------- Plant disease ----------
export interface DiseasePrediction {
  label: string;
  crop: string;
  condition: string;
  confidence: number;
}

export interface DiseaseResponse {
  disease: string;
  disease_analysis: string[];
  pest_detected: string;
  pest_analysis: string[];
  model_predictions: DiseasePrediction[];
  source: string;
}

export const classifyDisease = (body: { plant_image_base64: string; pest_image_base64: string; language: string }) =>
  request<DiseaseResponse>('/classify-disease', body);

// ---------- AgriBot ----------
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export const sendChat = (body: { message: string; history: ChatTurn[]; language: string }) =>
  request<{ answer: string }>('/chat', body);

export const sendVoice = (body: { audio: string; language: string }) =>
  request<{ transcript: string; answer: string; audio_url: string | null }>('/voice/process', body);

// ---------- helpers ----------
/** Read a File as base64 (without the "data:...;base64," prefix). */
export const fileToBase64 = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') resolve(result.split(',')[1] ?? '');
      else reject(new Error('Could not read file'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
