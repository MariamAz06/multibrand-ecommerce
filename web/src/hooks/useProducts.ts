import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  fetchBrandBySlug,
  fetchBrands,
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
