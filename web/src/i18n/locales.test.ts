import { describe, expect, it } from 'vitest'
import { GOVERNORATES } from '../lib/governorates'
import { SIZE_GUIDES } from '../lib/sizeGuide'
import { GENRES, PRODUCT_TYPES } from '../types'
import ar from './locales/ar.json'
import en from './locales/en.json'
import fr from './locales/fr.json'

const LOCALES = { fr, en, ar } as const
type Lang = keyof typeof LOCALES
const LANGS = Object.keys(LOCALES) as Lang[]

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/
/** i18next retombe sur `_other` : en français, `many` (grands nombres ronds) s'écrit comme `other` */
const OPTIONAL_PLURALS: Partial<Record<Lang, string[]>> = { fr: ['many'] }

/** Statuts de commande renvoyés par l'API (api/src/orders/schemas/order.schema.ts) */
const ORDER_STATUSES = ['en_attente', 'confirmee', 'expediee', 'livree', 'annulee']
const LOYALTY_TYPES = ['earn', 'redeem', 'refund', 'adjust']
/** Couleurs présentes dans le catalogue (champ `couleur` des variantes) */
const CATALOG_COLORS = ['Beige', 'Blanc', 'Bleu', 'Camel', 'Cognac', 'Gris', 'Kaki', 'Marine', 'Marron', 'Noir', 'Rouge', 'Vert']

function flatten(node: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value !== null && typeof value === 'object') {
      for (const [k, v] of flatten(value, path)) out.set(k, v)
    } else {
      out.set(path, String(value))
    }
  }
  return out
}

const FLAT = Object.fromEntries(LANGS.map((lang) => [lang, flatten(LOCALES[lang])])) as Record<
  Lang,
  Map<string, string>
>

/** Clé de base → formes présentes (`''` pour une clé sans pluriel) */
function groups(lang: Lang): Map<string, Set<string>> {
  const flat = FLAT[lang]
  const out = new Map<string, Set<string>>()
  for (const key of flat.keys()) {
    const match = PLURAL_SUFFIX.exec(key)
    const base = match ? key.slice(0, match.index) : key
    const isPlural = match !== null && flat.has(`${base}_other`)
    const id = isPlural ? base : key
    const forms = out.get(id) ?? new Set<string>()
    forms.add(isPlural ? match[1] : '')
    out.set(id, forms)
  }
  return out
}

const GROUPS = Object.fromEntries(LANGS.map((lang) => [lang, groups(lang)])) as Record<
  Lang,
  Map<string, Set<string>>
>

function hasKey(lang: Lang, key: string) {
  return GROUPS[lang].has(key)
}

function variables(lang: Lang, base: string): string[] {
  const vars = new Set<string>()
  for (const form of GROUPS[lang].get(base) ?? []) {
    const value = FLAT[lang].get(form ? `${base}_${form}` : base) ?? ''
    for (const m of value.matchAll(/\{\{\s*([\w.]+)\s*(?:,[^}]*)?\}\}/g)) vars.add(m[1])
  }
  return [...vars].sort()
}

describe('fichiers de traduction', () => {
  const allBases = [...new Set(LANGS.flatMap((lang) => [...GROUPS[lang].keys()]))].sort()

  it.each(LANGS)('%s contient toutes les clés des autres langues', (lang) => {
    const missing = allBases.filter((base) => !hasKey(lang, base))
    expect(missing, `clés absentes de ${lang}.json`).toEqual([])
  })

  it.each(LANGS)('%s définit toutes les formes plurielles de sa langue', (lang) => {
    const required = new Intl.PluralRules(lang)
      .resolvedOptions()
      .pluralCategories.filter((c) => !OPTIONAL_PLURALS[lang]?.includes(c))
    const incomplete: string[] = []
    for (const [base, forms] of GROUPS[lang]) {
      if (forms.has('')) continue
      const absent = required.filter((c) => !forms.has(c))
      if (absent.length > 0) incomplete.push(`${base} (${absent.join(', ')})`)
    }
    expect(incomplete, `pluriels incomplets dans ${lang}.json`).toEqual([])
  })

  it.each(LANGS)('%s ne contient aucune traduction vide', (lang) => {
    const empty = [...FLAT[lang]].filter(([, v]) => v.trim() === '').map(([k]) => k)
    expect(empty).toEqual([])
  })

  it('les variables {{…}} sont les mêmes dans toutes les langues', () => {
    const mismatches: string[] = []
    for (const base of allBases) {
      const [ref, ...others] = LANGS.map((lang) => variables(lang, base).join(','))
      if (others.some((v) => v !== ref)) {
        mismatches.push(`${base}: ${LANGS.map((l) => `${l}=[${variables(l, base)}]`).join(' ')}`)
      }
    }
    expect(mismatches).toEqual([])
  })
})

describe('clés utilisées par le code', () => {
  const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>

  const used = new Set<string>()
  for (const code of Object.values(sources)) {
    for (const m of code.matchAll(/\b(?:t|translate|i18n\.t)\(\s*(['"`])([a-zA-Z][\w.-]*)\1/g)) {
      used.add(m[2])
    }
  }

  it('repère bien les appels t(…) du code', () => {
    expect(used.size).toBeGreaterThan(300)
  })

  it.each(LANGS)('toutes les clés statiques existent dans %s', (lang) => {
    const missing = [...used].filter((key) => !hasKey(lang, key)).sort()
    expect(missing, `clés utilisées mais absentes de ${lang}.json`).toEqual([])
  })

  it.each(LANGS)('toutes les clés construites dynamiquement existent dans %s', (lang) => {
    const dynamic = [
      ...GENRES.flatMap((g) => [`genres.${g}`, `home.genreCopy.${g}`]),
      ...PRODUCT_TYPES.map((type) => `types.${type}`),
      ...ORDER_STATUSES.map((s) => `order.status_${s}`),
      ...LOYALTY_TYPES.map((type) => `loyalty.${type}`),
      ...['shipping', 'cod', 'returns'].map((k) => `trust.${k}`),
      ...['light', 'dark', 'system'].map((mode) => `theme.${mode}`),
      ...CATALOG_COLORS.map((c) => `colors.${c.toLowerCase()}`),
      ...GOVERNORATES.map((g) => `governorates.${g}`),
      ...Object.entries(SIZE_GUIDES).flatMap(([tab, guide]) => [
        `sizeGuide.tabs.${tab}`,
        ...guide.columns.map((c) => `sizeGuide.cols.${c}`),
        ...guide.tips.map((tip) => `sizeGuide.howTo.${tip}`),
      ]),
    ]
    const missing = dynamic.filter((key) => !hasKey(lang, key))
    expect(missing).toEqual([])
  })
})
