import { AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { apiErrorMessage } from '@/lib/errors';

const ApiErrorAlert = ({ error }: { error: unknown }) => {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <Alert variant="destructive" className="mt-6">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>{t('errors.title')}</AlertTitle>
      <AlertDescription>{apiErrorMessage(error, t)}</AlertDescription>
    </Alert>
  );
};

export default ApiErrorAlert;
