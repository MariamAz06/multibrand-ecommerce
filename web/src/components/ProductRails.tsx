import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { getRecentlyViewed } from '../hooks/useRecentlyViewed'
import { isAppLang } from '../i18n'
import { fetchProductsByIds, fetchRelated } from '../lib/api'
import type { ProductCard as ProductCardType } from '../types'
import { ProductCard } from './ProductCard'

function Rail({
  title,
  items,
}: {
  title: string
  items: ProductCardType[]
}) {
  if (items.length === 0) return null
  return (
    <section className="product-rail" aria-label={title}>
      <h2 className="product-rail-title font-display">{title}</h2>
      <div className="product-rail-track">
        {items.map((p, i) => (
          <div key={p._id} className="product-rail-item">
            <ProductCard product={p} index={i} />
          </div>
        ))}
      </div>
    </section>
  )
}

/** « Vous aimerez aussi », « Complétez le look » et « Récemment consultés ». */
export function ProductRails({
  slug,
  productId,
}: {
  slug: string
  productId: string
}) {
  const { t, i18n } = useTranslation()
  const lang = isAppLang(i18n.language) ? i18n.language : 'fr'

  const related = useQuery({
    queryKey: ['related', slug, lang],
    queryFn: () => fetchRelated(slug, lang),
    staleTime: 5 * 60_000,
  })

  // Lu à chaque rendu : la page enregistre le produit courant, on l'exclut ensuite.
  const recentIds = useMemo(
    () => getRecentlyViewed().filter((id) => id !== productId),
    [productId],
  )
  const recent = useQuery({
    queryKey: ['recently-viewed', recentIds.join(','), lang],
    queryFn: () => fetchProductsByIds(recentIds, lang),
    enabled: recentIds.length > 0,
    staleTime: 60_000,
  })

  return (
    <div className="product-rails">
      <Rail title={t('related.similar')} items={related.data?.similaires ?? []} />
      <Rail title={t('related.look')} items={related.data?.completerLook ?? []} />
      <Rail title={t('related.recent')} items={recent.data?.items ?? []} />
    </div>
  )
}
