import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, Bug, CheckCircle2, Cpu, Leaf, Loader2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import ApiErrorAlert from '@/components/ApiErrorAlert';
import { classifyDisease, fileToBase64 } from '@/lib/api';

/** Object URL for an image preview, revoked when the file changes or the page unmounts. */
const usePreview = (file: File | null) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
};

const UploadCard = ({ icon, title, hint, file, onFile }: {
  icon: React.ReactNode; title: string; hint: string; file: File | null; onFile: (f: File | null) => void;
}) => {
  const preview = usePreview(file);
  return (
    <Card className="transition-all hover:shadow-md">
      <CardHeader className="text-center pb-2">
        <div className="mx-auto">{icon}</div>
        <CardTitle className="text-lg mt-2">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6">
            {preview ? (
              <img src={preview} alt={title} className="h-40 w-full object-contain mb-3 rounded" />
            ) : (
              <Upload className="h-8 w-8 text-gray-400 mb-2" />
            )}
            <p className="text-sm text-gray-500 mb-2 text-center break-all">{file ? file.name : hint}</p>
            <Input type="file" accept="image/*" className="max-w-xs" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const PlantDisease = () => {
  const { t, i18n } = useTranslation();
  const [plantFile, setPlantFile] = useState<File | null>(null);
  const [pestFile, setPestFile] = useState<File | null>(null);
  const [formError, setFormError] = useState('');

  const mutation = useMutation({
    mutationFn: async () =>
      classifyDisease({
        plant_image_base64: plantFile ? await fileToBase64(plantFile) : '',
        pest_image_base64: pestFile ? await fileToBase64(pestFile) : '',
        language: i18n.resolvedLanguage ?? 'en',
      }),
    onSuccess: () =>
      setTimeout(() => document.getElementById('results-section')?.scrollIntoView({ behavior: 'smooth' }), 100),
  });

  const analyze = () => {
    if (!plantFile && !pestFile) {
      setFormError(t('plantDisease.needImage'));
      return;
    }
    setFormError('');
    mutation.mutate();
  };

  const results = mutation.data;
  const best = results?.model_predictions[0];

  return (
    <div className="min-h-screen bg-background">
      <Navigation isHomePage={false} />

      <main className="pt-20">
        <div className="bg-gradient-to-r from-destructive to-primary text-white py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center mb-4">
              <Link to="/" className="inline-flex items-center text-white/80 hover:text-white">
                <ArrowLeft className="h-5 w-5 mr-2" />
                {t('plantDisease.backToHome')}
              </Link>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">{t('plantDisease.title')}</h1>
            <p className="text-xl text-white/90 max-w-3xl">{t('plantDisease.description')}</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-gradient-to-br from-destructive/10 to-primary/5 rounded-2xl p-8 md:p-12">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6 text-center">
              {t('plantDisease.identifyIssueQuestion')}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <UploadCard
                icon={<Leaf className="h-10 w-10 text-primary" />}
                title={t('plantDisease.plantImageUpload')}
                hint={t('plantDisease.uploadPlantPhoto')}
                file={plantFile}
                onFile={setPlantFile}
              />
              <UploadCard
                icon={<Bug className="h-10 w-10 text-primary" />}
                title={t('plantDisease.pestImageUpload')}
                hint={t('plantDisease.uploadPestPhoto')}
                file={pestFile}
                onFile={setPestFile}
              />
            </div>

            {formError && <p className="mb-4 text-center text-destructive font-medium">{formError}</p>}
            <ApiErrorAlert error={mutation.error} />

            <div className="flex justify-center mt-6">
              <Button size="lg" onClick={analyze} className="px-8 py-6 text-lg font-medium" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    {t('plantDisease.analyzing')}
                  </>
                ) : (
                  t('plantDisease.analyze')
                )}
              </Button>
            </div>
          </div>
        </div>

        {results && (
          <div id="results-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">{t('plantDisease.resultsTitle')}</h2>

            <Alert className="mb-6 border-green-500 bg-green-50">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800">{t('plantDisease.analysisComplete')}</AlertTitle>
              <AlertDescription className="text-green-700">{t('plantDisease.analysisCompleteText')}</AlertDescription>
            </Alert>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {results.disease && (
                <Card className="border-l-4 border-l-primary">
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <Leaf className="h-8 w-8 text-primary mt-1" />
                      <div>
                        <CardTitle>{t('plantDisease.diseaseAnalysis')}</CardTitle>
                        <CardDescription className="text-lg font-medium mt-2">
                          {t('plantDisease.detected')}: {results.disease}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted/50 p-4 rounded-lg">
                      <h4 className="font-medium mb-2">{t('plantDisease.recommendations')}</h4>
                      <ul className="list-disc pl-5 space-y-1">
                        {results.disease_analysis.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              )}

              {results.pest_detected && (
                <Card className="border-l-4 border-l-destructive">
                  <CardHeader>
                    <div className="flex items-start gap-4">
                      <Bug className="h-8 w-8 text-destructive mt-1" />
                      <div>
                        <CardTitle>{t('plantDisease.pestAnalysis')}</CardTitle>
                        <CardDescription className="text-lg font-medium mt-2">
                          {t('plantDisease.detected')}: {results.pest_detected}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted/50 p-4 rounded-lg">
                      <h4 className="font-medium mb-2">{t('plantDisease.controlMeasures')}</h4>
                      <ul className="list-disc pl-5 space-y-1">
                        {results.pest_analysis.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {best && (
              <div className="text-sm text-muted-foreground flex items-center gap-2">
                <Cpu className="h-4 w-4" />
                {t('plantDisease.modelPrediction', {
                  label: `${best.crop} – ${best.condition}`,
                  confidence: Math.round(best.confidence * 100),
                })}
              </div>
            )}
            <p className="text-xs text-muted-foreground mt-2">{t('plantDisease.disclaimer')}</p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default PlantDisease;
