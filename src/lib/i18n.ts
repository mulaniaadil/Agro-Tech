import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import enTranslation from '../locales/en.json';
import hiTranslation from '../locales/hi.json';
import paTranslation from '../locales/pa.json';

export const SUPPORTED_LANGUAGES = ['en', 'hi', 'pa'] as const;

i18n
  .use(LanguageDetector) // 1st: saved choice in localStorage, 2nd: browser language
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: enTranslation },
      hi: { translation: hiTranslation },
      pa: { translation: paTranslation },
    },
    supportedLngs: SUPPORTED_LANGUAGES,
    nonExplicitSupportedLngs: true, // "hi-IN" or "en-US" from the browser map to "hi" / "en"
    load: 'languageOnly',
    fallbackLng: 'en',
    debug: import.meta.env.DEV && import.meta.env.MODE !== 'test',
    interpolation: {
      escapeValue: false, // React already escapes rendered text (XSS-safe)
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  });

// Keep <html lang> in sync for screen readers, fonts and SEO.
const setHtmlLang = (lng: string) => document.documentElement.setAttribute('lang', lng);
setHtmlLang(i18n.resolvedLanguage ?? 'en');
i18n.on('languageChanged', () => setHtmlLang(i18n.resolvedLanguage ?? 'en'));

export default i18n;
