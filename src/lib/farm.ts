import type { SoilType } from '@/lib/api';

export interface FarmConditions {
  area: string;
  temperature: string;
  humidity: string;
  moisture: string;
  soilType: SoilType | '';
  nitrogen: string;
  phosphorus: string;
  potassium: string;
  ph: string;
}

export const EMPTY_CONDITIONS: FarmConditions = {
  area: '',
  temperature: '',
  humidity: '',
  moisture: '',
  soilType: '',
  nitrogen: '',
  phosphorus: '',
  potassium: '',
  ph: '',
};

/** Convert the string form state into the numeric API payload. */
export const toPayload = (c: FarmConditions, language: string) => ({
  area_ha: Number(c.area),
  temperature: Number(c.temperature),
  humidity: Number(c.humidity),
  moisture: Number(c.moisture),
  soil_type: c.soilType as SoilType,
  nitrogen: Number(c.nitrogen),
  phosphorus: Number(c.phosphorus),
  potassium: Number(c.potassium),
  ph: Number(c.ph),
  language,
});
