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

// Construire un Intl.NumberFormat coûte bien plus que formater : un par locale et options
const numberFormats = new Map<string, Intl.NumberFormat>()

function numberFormat(locale: string, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${options ? JSON.stringify(options) : ''}`
  let format = numberFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    numberFormats.set(key, format)
  }
  return format
}

const PRICE_OPTIONS: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'TND',
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
}

/** Affiche un prix stocké en millimes → TND */
export function formatPrice(millimes: number, lang?: string): string {
  return numberFormat(resolveLocale(lang), PRICE_OPTIONS).format(millimes / 1000)
}

export function formatNumber(
  value: number,
  lang?: string,
  options?: Intl.NumberFormatOptions,
): string {
  return numberFormat(resolveLocale(lang), options).format(value)
}

/** Note moyenne sur 5 avec une décimale : « 4,5 » en français, « 4.5 » en anglais */
export function formatRating(value: number, lang?: string): string {
  return formatNumber(value, lang, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

export function formatDate(
  value: string | number | Date,
  lang?: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Date(value).toLocaleDateString(resolveLocale(lang), options)
}

export function formatDateTime(value: string | number | Date, lang?: string): string {
  return new Date(value).toLocaleString(resolveLocale(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
