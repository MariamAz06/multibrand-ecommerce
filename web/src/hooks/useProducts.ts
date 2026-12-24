import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  fetchBrandBySlug,
  fetchBrands,
  fetchFacets,
  fetchProductBySlug,
  fetchProducts,
} from '../lib/api'
import { isAppLang } from '../i18n'
import type { ProductFilters } from '../types'

export function useProducts(
  filters: Omit<ProductFilters, 'cursor' | 'lang'>,
  enabled = true,
) {
  const { i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  return useInfiniteQuery({
    queryKey: ['products', filters, lang],
    enabled,
    queryFn: ({ pageParam }) =>
      fetchProducts({ ...filters, cursor: pageParam, limit: 20, lang }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // Retour arrière : les pages déjà vues s'affichent sans attendre le réseau
    staleTime: 60_000,
  })
}

export function useCatalogFacets(
  filters: Omit<ProductFilters, 'cursor' | 'lang' | 'limit'>,
  enabled = true,
) {
  const { i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'
  const { tri: _tri, ...facetFilters } = filters

  return useQuery({
    queryKey: ['facets', facetFilters, lang],
    queryFn: () => fetchFacets({ ...facetFilters, lang }),
    enabled,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useProduct(slug: string | undefined) {
  const { i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  return useQuery({
    queryKey: ['product', slug, lang],
    queryFn: () => fetchProductBySlug(slug!, lang),
    enabled: Boolean(slug),
  })
}

export function useBrands() {
  const { i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  return useQuery({
    queryKey: ['brands', lang],
    queryFn: () => fetchBrands(lang),
  })
}

export function useBrand(slug: string | undefined) {
  const { i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  return useQuery({
    queryKey: ['brand', slug, lang],
    queryFn: () => fetchBrandBySlug(slug!, lang),
    enabled: Boolean(slug),
  })
}
