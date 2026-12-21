import i18n, { isAppLang } from '../i18n'
import { fetchProductBySlug } from './api'
import { queryClient } from './queryClient'

const prefetched = new Set<string>()

function currentLang() {
  return isAppLang(i18n.language) ? i18n.language : 'fr'
}

/** Prefetch PDP data + route chunk on card hover. */
export function prefetchProductRoute(slug: string, lang = currentLang()) {
  const key = `${lang}:${slug}`
  if (prefetched.has(key)) return
  prefetched.add(key)

  void import('../pages/ProductPage')
  void queryClient.prefetchQuery({
    queryKey: ['product', slug, lang],
    queryFn: () => fetchProductBySlug(slug, lang),
  })
}