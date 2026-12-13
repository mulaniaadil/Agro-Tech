import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SOIL_TYPES, type SoilType } from '@/lib/api';
import type { FarmConditions } from '@/lib/farm';

type NumericKey = Exclude<keyof FarmConditions, 'soilType'>;

const NUMBER_FIELDS: { key: NumericKey; label: string; placeholder: string; min: number; max: number; step: string }[] = [
  { key: 'area', label: 'form.area', placeholder: '2.5', min: 0.01, max: 10000, step: '0.01' },
  { key: 'temperature', label: 'form.temperature', placeholder: '25', min: -10, max: 60, step: '0.1' },
  { key: 'humidity', label: 'form.humidity', placeholder: '60', min: 0, max: 100, step: '1' },
  { key: 'moisture', label: 'form.moisture', placeholder: '35', min: 0, max: 100, step: '1' },
  { key: 'nitrogen', label: 'form.nitrogen', placeholder: '50', min: 0, max: 1000, step: '0.1' },
  { key: 'phosphorus', label: 'form.phosphorus', placeholder: '20', min: 0, max: 1000, step: '0.1' },
  { key: 'potassium', label: 'form.potassium', placeholder: '30', min: 0, max: 1000, step: '0.1' },
  { key: 'ph', label: 'form.ph', placeholder: '6.8', min: 0, max: 14, step: '0.1' },
];

interface Props {
  value: FarmConditions;
  onChange: (next: FarmConditions) => void;
}

const FarmConditionsFields = ({ value, onChange }: Props) => {
  const { t } = useTranslation();
  const set = <K extends keyof FarmConditions>(key: K, v: FarmConditions[K]) => onChange({ ...value, [key]: v });

  const field = (f: (typeof NUMBER_FIELDS)[number]) => (
    <div key={f.key} className="space-y-2">
      <Label htmlFor={f.key} className="text-foreground font-medium">{t(f.label)}</Label>
      <Input
        id={f.key}
        name={f.key}
        type="number"
        inputMode="decimal"
        min={f.min}
        max={f.max}
        step={f.step}
        placeholder={`${t('form.example')} ${f.placeholder}`}
        value={value[f.key]}
        onChange={(e) => set(f.key, e.target.value)}
        required
      />
    </div>
  );

  return (
    <>
      {NUMBER_FIELDS.slice(0, 4).map(field)}
      <div className="space-y-2">
        <Label htmlFor="soilType" className="text-foreground font-medium">{t('form.soilType')}</Label>
        <Select value={value.soilType} onValueChange={(v) => set('soilType', v as SoilType)}>
          <SelectTrigger id="soilType">
            <SelectValue placeholder={t('form.selectSoilType')} />
          </SelectTrigger>
          <SelectContent>
            {SOIL_TYPES.map((s) => (
              <SelectItem key={s} value={s}>{t(`soilTypes.${s}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {NUMBER_FIELDS.slice(4).map(field)}
    </>
  );
};

export default FarmConditionsFields;
