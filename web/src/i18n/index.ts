import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import ar from './locales/ar.json'
import en from './locales/en.json'
import fr from './locales/fr.json'

export const SUPPORTED_LANGS = ['fr', 'en', 'ar'] as const
export type AppLang = (typeof SUPPORTED_LANGS)[number]

export function isAppLang(value: string | undefined): value is AppLang {
  return SUPPORTED_LANGS.includes(value as AppLang)
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      en: { translation: en },
      ar: { translation: ar },
    },
    fallbackLng: 'fr',
    supportedLngs: [...SUPPORTED_LANGS],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'boutique_lang',
    },
  })

export function applyDocumentDirection(lang: string) {
  const resolved = isAppLang(lang) ? lang : 'fr'
  document.documentElement.lang = resolved
  document.documentElement.dir = resolved === 'ar' ? 'rtl' : 'ltr'
}

applyDocumentDirection(i18n.language)

i18n.on('languageChanged', applyDocumentDirection)

export default i18n
