// Crops the backend fertilizer solver knows (backend/app/services/fertilizer.py CROP_NUTRIENT_REQ).
export const FERTILIZER_CROPS = [
  'wheat',
  'paddy',
  'maize',
  'barley',
  'cotton',
  'sugarcane',
  'millets',
  'pulses',
  'ground nuts',
  'oil seeds',
  'tobacco',
] as const;

/** Translation key for a crop name: "ground nuts" -> "ground_nuts". */
export const cropKey = (crop: string) => crop.trim().toLowerCase().replace(/\s+/g, '_');
