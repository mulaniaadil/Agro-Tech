import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle, Database, Leaf, Loader2, Sparkles, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import ApiErrorAlert from '@/components/ApiErrorAlert';
import FarmConditionsFields from '@/components/FarmConditionsFields';
import { EMPTY_CONDITIONS, toPayload, type FarmConditions } from '@/lib/farm';
import { recommendFertilizer, type FertilizerResponse, type NutrientLevel } from '@/lib/api';
import { cropKey, FERTILIZER_CROPS } from '@/lib/crops';

const LEVEL_STYLES: Record<NutrientLevel, string> = {
  low: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-800',
  adequate: 'bg-green-100 text-green-700',
};

const Fertilizer = () => {
  const { t, i18n } = useTranslation();
  const [crop, setCrop] = useState('');
  const [conditions, setConditions] = useState<FarmConditions>(EMPTY_CONDITIONS);
  const [formError, setFormError] = useState('');

  const mutation = useMutation({
    mutationFn: recommendFertilizer,
    onSuccess: () =>
      setTimeout(() => document.getElementById('advisory-section')?.scrollIntoView({ behavior: 'smooth' }), 100),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!crop || !conditions.soilType) {
      setFormError(t('form.selectRequired'));
      return;
    }
    setFormError('');
    mutation.mutate({ crop, ...toPayload(conditions, i18n.resolvedLanguage ?? 'en') });
  };

  const reset = () => {
    mutation.reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation isHomePage={false} />

      <main className="pt-20">
        <div className="bg-gradient-to-r from-primary to-accent text-white py-16 print:hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center mb-6">
              <Link to="/" className="inline-flex items-center text-white/80 hover:text-white transition-colors">
                <ArrowLeft className="h-5 w-5 mr-2" />
                {t('fertilizer.backToHome', 'Back to Home')}
              </Link>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">{t('fertilizer.title', 'Fertilizer & Soil Health')}</h1>
            <p className="text-xl text-white/90 max-w-3xl">{t('fertilizer.description')}</p>
          </div>
        </div>

        <div className="section-container print:hidden">
          <div className="section-content">
            <div className="max-w-4xl mx-auto">
              <form onSubmit={handleSubmit} className="bg-card rounded-xl shadow-lg p-8 border border-border">
                <h2 className="text-3xl font-bold text-foreground mb-2 text-center">{t('fertilizer.formTitle')}</h2>
                <p className="text-center text-muted-foreground mb-8">{t('form.soilCardHint')}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="crop" className="text-foreground font-medium">{t('fertilizer.cropType')}</Label>
                    <Select value={crop} onValueChange={setCrop}>
                      <SelectTrigger id="crop">
                        <SelectValue placeholder={t('form.selectCrop')} />
                      </SelectTrigger>
                      <SelectContent>
                        {FERTILIZER_CROPS.map((c) => (
                          <SelectItem key={c} value={c}>{t(`crops.${cropKey(c)}`)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <FarmConditionsFields value={conditions} onChange={setConditions} />
                </div>

                {formError && <p className="mt-6 text-center text-destructive font-medium">{formError}</p>}
                <ApiErrorAlert error={mutation.error} />

                <div className="mt-8 text-center">
                  <Button type="submit" className="btn-hero px-12" disabled={mutation.isPending}>
                    {mutation.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Target className="mr-2 h-5 w-5" />}
                    {mutation.isPending ? t('form.calculating') : t('fertilizer.getAdvisory')}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {mutation.data && <FertilizerReport data={mutation.data} conditions={conditions} onReset={reset} />}
      </main>

      <Footer />
    </div>
  );
};

const FertilizerReport = ({ data, conditions, onReset }: { data: FertilizerResponse; conditions: FarmConditions; onReset: () => void }) => {
  const { t } = useTranslation();
  const kg = (n: number) => `${n.toLocaleString()} ${t('units.kg')}`;
  const products = [
    { name: t('fertilizer.dap'), total: data.total.dap_kg, perHa: data.per_hectare.dap_kg, hint: t('fertilizer.dapHint') },
    { name: t('fertilizer.urea'), total: data.total.urea_kg, perHa: data.per_hectare.urea_kg, hint: t('fertilizer.ureaHint') },
    { name: t('fertilizer.mop'), total: data.total.mop_kg, perHa: data.per_hectare.mop_kg, hint: t('fertilizer.mopHint') },
  ];

  return (
    <div id="advisory-section" className="section-container bg-gradient-to-br from-accent/5 to-primary/5">
      <div className="section-content">
        <div className="max-w-4xl mx-auto bg-card rounded-xl shadow-xl p-8 border border-border space-y-8">
          <div className="flex items-center">
            <CheckCircle className="h-8 w-8 text-accent mr-3" />
            <h2 className="text-3xl font-bold text-foreground">{t('fertilizer.advisoryReport')}</h2>
          </div>

          <div className="bg-gradient-to-r from-primary/10 to-accent/10 p-6 rounded-lg">
            <h3 className="text-xl font-semibold text-foreground mb-2 flex items-center">
              <Leaf className="mr-2 h-5 w-5 text-primary" />
              {t('fertilizer.crop')}: {t(`crops.${cropKey(data.crop)}`)}
            </h3>
            <p className="text-muted-foreground">
              {t('fertilizer.area')}: {data.area_ha} {t('fertilizer.hectares')} | {t('form.soilType')}:{' '}
              {t(`soilTypes.${conditions.soilType}`)} | {t('fertilizer.phLabel')}: {conditions.ph}
            </p>
          </div>

          {/* Quantities to buy */}
          <section>
            <h3 className="text-xl font-semibold text-foreground mb-1">{t('fertilizer.fertilizerRequirements')}</h3>
            <p className="text-sm text-muted-foreground mb-4">{t('fertilizer.forWholeField', { area: data.area_ha })}</p>
            <div className="grid sm:grid-cols-3 gap-4">
              {products.map((p) => (
                <div key={p.name} className="border border-border rounded-lg p-5 text-center">
                  <div className="text-sm font-medium text-muted-foreground">{p.name}</div>
                  <div className="text-3xl font-bold text-primary my-1">{kg(p.total)}</div>
                  <div className="text-xs text-muted-foreground">{kg(p.perHa)} / {t('units.ha')}</div>
                  <div className="text-xs text-muted-foreground mt-2">{p.hint}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Soil status */}
          <section className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xl font-semibold text-foreground mb-4">{t('fertilizer.currentNutrients')}</h3>
              <div className="space-y-3">
                {(['N', 'P', 'K'] as const).map((n) => (
                  <div key={n} className="flex items-center justify-between border border-border p-3 rounded-lg">
                    <span className="font-medium">{t(`nutrients.${n}`)}</span>
                    <span className="flex items-center gap-3">
                      {data.deficiency_per_ha[n] > 0 && (
                        <span className="text-sm text-muted-foreground">
                          {t('fertilizer.shortBy', { amount: `${data.deficiency_per_ha[n]} ${t('units.kg')}/${t('units.ha')}` })}
                        </span>
                      )}
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${LEVEL_STYLES[data.soil_status[n]]}`}>
                        {t(`levels.${data.soil_status[n]}`)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-foreground mb-4">{t('fertilizer.soilCondition')}</h3>
              <div className="border border-border p-4 rounded-lg">
                <div className="font-semibold text-primary mb-1">{t(`ph.${data.ph.category}.label`)}</div>
                <p className="text-sm text-muted-foreground">{t(`ph.${data.ph.category}.advice`)}</p>
              </div>
            </div>
          </section>

          {/* Schedule */}
          <section>
            <h3 className="text-xl font-semibold text-foreground mb-4">{t('fertilizer.applicationTiming')}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="text-left p-3">{t('schedule.when')}</th>
                    <th className="text-left p-3">{t('schedule.fertilizer')}</th>
                    <th className="text-right p-3">{t('schedule.amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.schedule.map((s, i) => (
                    <tr key={i} className="border-b border-border">
                      <td className="p-3">{t(`schedule.${s.stage}`)}</td>
                      <td className="p-3">{s.fertilizer}</td>
                      <td className="p-3 text-right font-semibold">{kg(s.amount_kg)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* AI explanation */}
          <section className="bg-muted/50 p-6 rounded-lg">
            <h3 className="text-lg font-semibold text-foreground mb-2 flex items-center">
              <Sparkles className="h-5 w-5 mr-2 text-accent" /> {t('fertilizer.aiAdvisory')}
            </h3>
            {data.advisory ? (
              <p className="whitespace-pre-line leading-relaxed">{data.advisory}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t('fertilizer.aiAdvisoryOff')}</p>
            )}
          </section>

          {/* Evidence from the dataset */}
          <section>
            <h3 className="text-lg font-semibold text-foreground mb-1 flex items-center">
              <Database className="h-5 w-5 mr-2 text-primary" /> {t('fertilizer.similarCases')}
            </h3>
            <p className="text-sm text-muted-foreground mb-3">
              {t('fertilizer.similarCasesHint')}
              {data.dataset_suggestion && <> {t('fertilizer.datasetSuggestion', { name: data.dataset_suggestion })}</>}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="text-left p-2">{t('fertilizer.crop')}</th>
                    <th className="text-left p-2">{t('form.soilType')}</th>
                    <th className="text-right p-2">N</th>
                    <th className="text-right p-2">P</th>
                    <th className="text-right p-2">K</th>
                    <th className="text-left p-2">{t('schedule.fertilizer')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.similar_cases.map((c, i) => (
                    <tr key={i} className="border-b border-border">
                      <td className="p-2">{c.crop}</td>
                      <td className="p-2">{c.soil_type}</td>
                      <td className="p-2 text-right">{c.nitrogen}</td>
                      <td className="p-2 text-right">{c.phosphorus}</td>
                      <td className="p-2 text-right">{c.potassium}</td>
                      <td className="p-2 font-medium">{c.fertilizer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-xs text-muted-foreground">{t('fertilizer.disclaimer')}</p>

          <div className="text-center pt-6 border-t border-border flex flex-col sm:flex-row gap-4 justify-center print:hidden">
            <Button onClick={() => window.print()} className="btn-section">{t('fertilizer.printReport')}</Button>
            <Button onClick={onReset} variant="outline" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground">
              {t('fertilizer.newAnalysis')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Fertilizer;
