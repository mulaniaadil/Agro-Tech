import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिंदी' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ' },
];

const LanguageSelector = () => {
  const { i18n, t } = useTranslation();

  // resolvedLanguage is always one of en/hi/pa (never "en-US"), so the dropdown always shows a label.
  // The detector caches the choice in localStorage, so it survives reloads.
  return (
    <div className="flex items-center">
      <Select value={i18n.resolvedLanguage ?? 'en'} onValueChange={(code) => void i18n.changeLanguage(code)}>
        <SelectTrigger
          className="w-[130px] bg-transparent border-none focus:ring-0 focus:ring-offset-0"
          aria-label={t('footer.language', 'Language')}
        >
          <div className="flex items-center space-x-2">
            <Globe className="h-4 w-4" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent>
          {LANGUAGES.map((language) => (
            <SelectItem key={language.code} value={language.code}>
              {language.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default LanguageSelector;
