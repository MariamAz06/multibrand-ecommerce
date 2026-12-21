import i18n from '../i18n/index'

const LOCALE_MAP: Record<string, string> = {
  fr: 'fr-TN',
  en: 'en-TN',
  ar: 'ar-TN',
}

export function resolveLocale(lang?: string): string {
  const code = (lang ?? i18n.language ?? 'fr').slice(0, 2)
  return LOCALE_MAP[code] ?? 'fr-TN'
}

/** Affiche un prix stocké en millimes → TND */
export function formatPrice(millimes: number, lang?: string): string {
  const dinars = millimes / 1000
  return new Intl.NumberFormat(resolveLocale(lang), {
    style: 'currency',
    currency: 'TND',
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(dinars)
}

export function formatNumber(value: number, lang?: string): string {
  return new Intl.NumberFormat(resolveLocale(lang)).format(value)
}
