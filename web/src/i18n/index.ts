import i18n, { type BackendModule } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import fr from './locales/fr.json'

export const SUPPORTED_LANGS = ['fr', 'en', 'ar'] as const
export type AppLang = (typeof SUPPORTED_LANGS)[number]

export function isAppLang(value: string | undefined): value is AppLang {
  return SUPPORTED_LANGS.includes(value as AppLang)
}

/**
 * fr (langue de repli) est dans le bundle principal ; en et ar sont des chunks séparés,
 * chargés par i18next avant que changeLanguage ne se résolve.
 */
const LAZY_LOCALES: Record<string, () => Promise<{ default: object }>> = {
  en: () => import('./locales/en.json'),
  ar: () => import('./locales/ar.json'),
}

const lazyLocales: BackendModule = {
  type: 'backend',
  init() {},
  read(language, _namespace, callback) {
    const load = LAZY_LOCALES[language]
    if (!load) return callback(null, {})
    load().then(
      (mod) => callback(null, mod.default),
      (err: Error) => callback(err, false),
    )
  },
}

void i18n
  .use(lazyLocales)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
    },
    partialBundledLanguages: true,
    fallbackLng: 'fr',
    supportedLngs: [...SUPPORTED_LANGS],
    interpolation: { escapeValue: false },
    detection: {
      // La langue de l'URL d'abord : sinon le premier rendu (et ses requêtes API) part dans la mauvaise langue
      order: ['path', 'localStorage', 'navigator'],
      lookupFromPathIndex: 0,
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
