import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Leaf, Loader2, Sparkles, Sprout, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import ApiErrorAlert from '@/components/ApiErrorAlert';
import FarmConditionsFields from '@/components/FarmConditionsFields';
import { EMPTY_CONDITIONS, toPayload, type FarmConditions } from '@/lib/farm';
import { recommendCrop, type CropResponse, type Season } from '@/lib/api';
import { cropKey } from '@/lib/crops';

const SEASONS: Season[] = ['kharif', 'rabi', 'zaid'];

const CropAdvisory = () => {
  const { t, i18n } = useTranslation();
  const [season, setSeason] = useState<Season | ''>('');
  const [conditions, setConditions] = useState<FarmConditions>(EMPTY_CONDITIONS);
  const [formError, setFormError] = useState('');

  const mutation = useMutation({
    mutationFn: recommendCrop,
    onSuccess: () =>
      setTimeout(() => document.getElementById('advisory-results')?.scrollIntoView({ behavior: 'smooth' }), 100),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!season || !conditions.soilType) {
      setFormError(t('form.selectRequired'));
      return;
    }
    setFormError('');
    mutation.mutate({ season, ...toPayload(conditions, i18n.resolvedLanguage ?? 'en') });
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
                {t('cropAdvisory.backToHome')}
              </Link>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-4 flex items-center">
              <Sprout className="h-10 w-10 mr-3" />
              {t('cropAdvisory.title')}
            </h1>
            <p className="text-xl text-white/90 max-w-3xl">{t('cropAdvisory.description')}</p>
          </div>
        </div>

        <div className="section-container print:hidden">
          <div className="section-content">
            <form onSubmit={handleSubmit} className="max-w-4xl mx-auto bg-card rounded-xl shadow-lg p-8 border border-border">
              <h2 className="text-3xl font-bold text-foreground mb-8 text-center">{t('cropAdvisory.formTitle')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="season" className="text-foreground font-medium">{t('cropAdvisory.seasonType')}</Label>
                  <Select value={season} onValueChange={(v) => setSeason(v as Season)}>
                    <SelectTrigger id="season">
                      <SelectValue placeholder={t('cropAdvisory.selectSeason')} />
                    </SelectTrigger>
                    <SelectContent>
                      {SEASONS.map((s) => (
                        <SelectItem key={s} value={s}>{t(`seasons.${s}`)}</SelectItem>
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
                  {mutation.isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                  {mutation.isPending ? t('form.calculating') : t('cropAdvisory.getAdvisory')}
                </Button>
              </div>
            </form>
          </div>
        </div>

        {mutation.data && <CropResults data={mutation.data} />}
      </main>

      <Footer />
    </div>
  );
};

const CropResults = ({ data }: { data: CropResponse }) => {
  const { t } = useTranslation();
  const [best, ...others] = data.recommendations;
  if (!best) return null;

  return (
    <div id="advisory-results" className="section-container bg-gradient-to-br from-accent/5 to-primary/5">
      <div className="section-content max-w-4xl mx-auto">
        <Card className="shadow-xl">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10">
            <CardTitle className="flex items-center gap-2">
              <Sprout className="h-6 w-6 text-primary" />
              {t('cropAdvisory.advisoryResults')}
            </CardTitle>
            <CardDescription>
              {t('cropAdvisory.basedOnInfo')} · {t(`seasons.${data.season}`)}
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6 space-y-8">
            <CropCard rank={1} crop={best} highlight />

            {others.length > 0 && (
              <div>
                <h3 className="font-semibold mb-3">{t('cropAdvisory.alternatives')}</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  {others.map((c, i) => (
                    <CropCard key={c.crop} rank={i + 2} crop={c} />
                  ))}
                </div>
              </div>
            )}

            <section className="bg-muted/50 p-6 rounded-lg">
              <h3 className="text-lg font-semibold mb-2 flex items-center">
                <Sparkles className="h-5 w-5 mr-2 text-accent" /> {t('cropAdvisory.advisory')}
              </h3>
              {data.advisory ? (
                <p className="whitespace-pre-line leading-relaxed">{data.advisory}</p>
              ) : (
                <p className="text-sm text-muted-foreground">{t('cropAdvisory.aiAdvisoryOff')}</p>
              )}
            </section>
          </CardContent>

          <CardFooter className="flex justify-between border-t pt-4 print:hidden">
            <p className="text-sm text-muted-foreground mr-4">{t('cropAdvisory.disclaimer')}</p>
            <Button variant="outline" onClick={() => window.print()}>{t('cropAdvisory.printReport')}</Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

const CropCard = ({ rank, crop, highlight = false }: { rank: number; crop: CropResponse['recommendations'][number]; highlight?: boolean }) => {
  const { t } = useTranslation();
  return (
    <div className={`rounded-lg border p-5 ${highlight ? 'border-primary bg-primary/5' : 'border-border'}`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className={`font-bold flex items-center gap-2 ${highlight ? 'text-2xl text-primary' : 'text-lg'}`}>
          <Leaf className="h-5 w-5" />
          {highlight ? `${t('cropAdvisory.recommendedCrop')}: ` : `#${rank} `}
          {t(`crops.${cropKey(crop.crop)}`)}
        </h3>
        <span className="text-sm font-semibold">{t('cropAdvisory.suitability', { score: crop.score })}</span>
      </div>
      <Progress value={crop.score} className="h-2 mb-4" />
      <ul className="space-y-1.5 text-sm">
        {crop.factors.map((f) => (
          <li key={f.name} className="flex items-start gap-2">
            {f.ok ? (
              <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-600 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 mt-0.5 text-amber-600 shrink-0" />
            )}
            <span>
              {t(`factors.${f.name}`)}: {f.ok ? t('factors.suitable') : t('factors.notIdeal')}{' '}
              <span className="text-muted-foreground">
                ({t('factors.ideal')} {f.name === 'soil' ? f.ideal.split(', ').map((s) => t(`soilTypes.${s}`)).join(', ')
                  : f.name === 'water' ? t(`levels.water_${f.ideal}`) : f.ideal})
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default CropAdvisory;
