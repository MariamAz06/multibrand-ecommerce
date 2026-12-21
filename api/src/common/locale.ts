export const LOCALES = ['fr', 'en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';

export type LocalizedString = {
  fr: string;
  en?: string;
  ar?: string;
};

/** Normalise ?lang= / Accept-Language → fr|en|ar */
export function parseLocale(raw?: string | null): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const code = raw.trim().toLowerCase().slice(0, 2);
  return (LOCALES as readonly string[]).includes(code)
    ? (code as Locale)
    : DEFAULT_LOCALE;
}

/** Résout un champ multilingue avec repli fr */
export function resolveLocalized(
  value: LocalizedString | string | undefined | null,
  lang: Locale,
): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] || value.fr || value.en || value.ar || '';
}

export function isLocalizedObject(value: unknown): value is LocalizedString {
  return (
    typeof value === 'object' &&
    value !== null &&
    'fr' in value &&
    typeof (value as LocalizedString).fr === 'string'
  );
}
