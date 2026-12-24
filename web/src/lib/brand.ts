/** Identité marque — changer ici pour renommer tout le site. */
export const BRAND = {
  name: 'Pour L Ameni',
  short: 'L',
  season: 'ss27',
  city: 'tunis',
  tagline: {
    fr: 'Mode tunisienne, rythme international.',
    en: 'Tunisian fashion, international pace.',
    ar: 'موضة تونسية بإيقاع عالمي.',
  },
} as const

/** Variantes générées de /brand/logo-light.png (scripts/optimize-images.mjs) */
export const BRAND_LOGO_WIDTHS = [224, 448, 800] as const