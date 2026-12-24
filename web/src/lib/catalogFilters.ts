import type {
  CatalogFacets,
  ProductCard,
  ProductFilters,
  ProductSort,
  TrancheAge,
} from '../types'

/**
 * Filtres du catalogue, sérialisés dans l'URL pour être partageables et rejoués
 * par le bouton retour : `?sous=robes,jupes&taille=M&marque=zara&min=50&max=250&promo=1&tri=prix_asc`.
 */

export const DEFAULT_SORT: ProductSort = 'nouveautes'
export const PRODUCT_SORTS: ProductSort[] = ['nouveautes', 'popularite', 'prix_asc', 'prix_desc']
export const TRANCHES_AGE: TrancheAge[] = ['0-2', '3-6', '7-12']

export type ListFacet = 'sous' | 'taille' | 'couleur' | 'marque'
export const LIST_FACETS: ListFacet[] = ['sous', 'taille', 'couleur', 'marque']
const MAX_LIST_VALUES = 20
const MAX_PRICE_TND = 100_000

export interface CatalogFilters {
  tri: ProductSort
  sous: string[]
  taille: string[]
  couleur: string[]
  marque: string[]
  /** Prix minimum en dinars (TND) */
  prixMin?: number
  /** Prix maximum en dinars (TND) */
  prixMax?: number
  promo: boolean
  stock: boolean
  age?: TrancheAge
}

export const EMPTY_FILTERS: CatalogFilters = {
  tri: DEFAULT_SORT,
  sous: [],
  taille: [],
  couleur: [],
  marque: [],
  promo: false,
  stock: false,
}

const MANAGED_KEYS = ['tri', 'promo', 'stock', 'age', 'min', 'max', ...LIST_FACETS]

function readList(params: URLSearchParams, key: string, lowercase = false): string[] {
  const values = params
    .getAll(key)
    .flatMap((raw) => raw.split(','))
    .map((v) => (lowercase ? v.trim().toLowerCase() : v.trim()))
    .filter(Boolean)
  return [...new Set(values)].slice(0, MAX_LIST_VALUES)
}

function readPrice(raw: string | null): number | undefined {
  if (!raw || !raw.trim()) return undefined
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0) return undefined
  return Math.min(Math.round(n), MAX_PRICE_TND)
}

export function normalizePriceRange(
  prixMin?: number,
  prixMax?: number,
): { prixMin?: number; prixMax?: number } {
  const min = prixMin !== undefined && prixMin > 0 ? Math.round(prixMin) : undefined
  const max = prixMax !== undefined && prixMax > 0 ? Math.round(prixMax) : undefined
  if (min !== undefined && max !== undefined && min > max) {
    return { prixMin: max, prixMax: min }
  }
  return { prixMin: min, prixMax: max }
}

export function parseCatalogSearch(
  params: URLSearchParams,
  { allowAge = false }: { allowAge?: boolean } = {},
): CatalogFilters {
  const tri = params.get('tri') as ProductSort | null
  const age = params.get('age') as TrancheAge | null
  const { prixMin, prixMax } = normalizePriceRange(
    readPrice(params.get('min')),
    readPrice(params.get('max')),
  )
  return {
    tri: tri && PRODUCT_SORTS.includes(tri) ? tri : DEFAULT_SORT,
    sous: readList(params, 'sous', true),
    taille: readList(params, 'taille'),
    couleur: readList(params, 'couleur'),
    marque: readList(params, 'marque', true),
    ...(prixMin !== undefined ? { prixMin } : {}),
    ...(prixMax !== undefined ? { prixMax } : {}),
    promo: params.get('promo') === '1',
    stock: params.get('stock') === '1',
    age: allowAge && age && TRANCHES_AGE.includes(age) ? age : undefined,
  }
}

/** Ordre de clés stable ; les paramètres étrangers au catalogue (utm…) sont conservés. */
export function catalogSearch(
  filters: CatalogFilters,
  base?: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams()
  base?.forEach((value, key) => {
    if (!MANAGED_KEYS.includes(key)) next.append(key, value)
  })
  for (const facet of LIST_FACETS) {
    if (filters[facet].length) next.set(facet, filters[facet].join(','))
  }
  const { prixMin, prixMax } = normalizePriceRange(filters.prixMin, filters.prixMax)
  if (prixMin !== undefined) next.set('min', String(prixMin))
  if (prixMax !== undefined) next.set('max', String(prixMax))
  if (filters.promo) next.set('promo', '1')
  if (filters.stock) next.set('stock', '1')
  if (filters.age) next.set('age', filters.age)
  if (filters.tri !== DEFAULT_SORT) next.set('tri', filters.tri)
  return next
}

export function catalogQueryString(filters: Partial<CatalogFilters>): string {
  const qs = catalogSearch({ ...EMPTY_FILTERS, ...filters }).toString()
  return qs ? `?${qs}` : ''
}

export function activeFilterCount(filters: CatalogFilters): number {
  const hasPrice = filters.prixMin !== undefined || filters.prixMax !== undefined
  return (
    LIST_FACETS.reduce((n, facet) => n + filters[facet].length, 0) +
    (hasPrice ? 1 : 0) +
    (filters.promo ? 1 : 0) +
    (filters.stock ? 1 : 0) +
    (filters.age ? 1 : 0)
  )
}

/** Retire tous les filtres mais garde le tri choisi. */
export function clearCatalogFilters(filters: CatalogFilters): CatalogFilters {
  return { ...EMPTY_FILTERS, tri: filters.tri }
}

export function toggleListValue(
  filters: CatalogFilters,
  facet: ListFacet,
  value: string,
): CatalogFilters {
  const list = filters[facet]
  return {
    ...filters,
    [facet]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
  }
}

export type FilterToken =
  | { facet: ListFacet; value: string }
  | { facet: 'prix'; min?: number; max?: number }
  | { facet: 'promo' | 'stock' }
  | { facet: 'age'; value: TrancheAge }

/** Un jeton par filtre actif, dans l'ordre d'affichage des puces. */
export function filterTokens(filters: CatalogFilters): FilterToken[] {
  const tokens: FilterToken[] = []
  for (const facet of LIST_FACETS) {
    for (const value of filters[facet]) tokens.push({ facet, value })
  }
  const { prixMin, prixMax } = normalizePriceRange(filters.prixMin, filters.prixMax)
  if (prixMin !== undefined || prixMax !== undefined) {
    tokens.push({ facet: 'prix', min: prixMin, max: prixMax })
  }
  if (filters.promo) tokens.push({ facet: 'promo' })
  if (filters.stock) tokens.push({ facet: 'stock' })
  if (filters.age) tokens.push({ facet: 'age', value: filters.age })
  return tokens
}

export function removeToken(filters: CatalogFilters, token: FilterToken): CatalogFilters {
  switch (token.facet) {
    case 'prix': {
      const { prixMin: _min, prixMax: _max, ...rest } = filters
      return rest
    }
    case 'promo':
      return { ...filters, promo: false }
    case 'stock':
      return { ...filters, stock: false }
    case 'age':
      return { ...filters, age: undefined }
    default:
      return { ...filters, [token.facet]: filters[token.facet].filter((v) => v !== token.value) }
  }
}

export function tokenKey(token: FilterToken): string {
  if (token.facet === 'prix') return `prix:${token.min ?? ''}-${token.max ?? ''}`
  return 'value' in token ? `${token.facet}:${token.value}` : token.facet
}

export function toProductFilters(
  filters: CatalogFilters,
): Pick<
  ProductFilters,
  | 'tri'
  | 'sousCategorie'
  | 'taille'
  | 'couleur'
  | 'marque'
  | 'prixMin'
  | 'prixMax'
  | 'promotion'
  | 'disponible'
  | 'trancheAge'
> {
  const list = (values: string[]) => (values.length ? values.join(',') : undefined)
  const { prixMin, prixMax } = normalizePriceRange(filters.prixMin, filters.prixMax)
  return {
    tri: filters.tri,
    sousCategorie: list(filters.sous),
    taille: list(filters.taille),
    couleur: list(filters.couleur),
    marque: list(filters.marque),
    prixMin: prixMin !== undefined ? prixMin * 1000 : undefined,
    prixMax: prixMax !== undefined ? prixMax * 1000 : undefined,
    promotion: filters.promo || undefined,
    disponible: filters.stock || undefined,
    trancheAge: filters.age,
  }
}

/**
 * Facettes de secours calculées localement à partir des produits déjà chargés
 * si l'endpoint `/products/facets` est indisponible.
 */
export function buildFallbackFacets(products: ProductCard[]): CatalogFacets {
  const sousMap = new Map<string, { genre: ProductCard['genre']; type: ProductCard['type']; count: number }>()
  const brandMap = new Map<string, { label: string; count: number }>()
  const sizeMap = new Map<string, number>()
  const colorMap = new Map<string, number>()
  let min: number | null = null
  let max: number | null = null
  let promoCount = 0
  let inStockCount = 0

  for (const p of products) {
    const effective = p.prixPromo && p.prixPromo > 0 ? p.prixPromo : p.prix
    min = min === null ? effective : Math.min(min, effective)
    max = max === null ? effective : Math.max(max, effective)
    if (p.prixPromo && p.prixPromo > 0) promoCount += 1

    if (p.sousCategorie) {
      const prev = sousMap.get(p.sousCategorie)
      sousMap.set(p.sousCategorie, {
        genre: p.genre,
        type: p.type,
        count: (prev?.count ?? 0) + 1,
      })
    }
    if (p.brandSlug) {
      const prev = brandMap.get(p.brandSlug)
      brandMap.set(p.brandSlug, { label: p.marque || p.brandSlug, count: (prev?.count ?? 0) + 1 })
    }

    const inStockVariants = (p.variantes ?? []).filter((v) => v.stock > 0)
    if (inStockVariants.length > 0) inStockCount += 1

    for (const taille of new Set(inStockVariants.map((v) => v.taille).filter(Boolean))) {
      sizeMap.set(taille, (sizeMap.get(taille) ?? 0) + 1)
    }
    const colors = inStockVariants.length
      ? inStockVariants.map((v) => v.couleur)
      : (p.couleurs ?? [])
    for (const couleur of new Set(colors.filter(Boolean))) {
      colorMap.set(couleur, (colorMap.get(couleur) ?? 0) + 1)
    }
  }

  return {
    total: products.length,
    sousCategories: [...sousMap.entries()]
      .map(([value, meta]) => ({ value, ...meta }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    marques: [...brandMap.entries()]
      .map(([value, meta]) => ({ value, ...meta }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    tailles: [...sizeMap.entries()].map(([value, count]) => ({ value, count })),
    couleurs: [...colorMap.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
    prixBounds: { min, max },
    promoCount,
    inStockCount,
  }
}
