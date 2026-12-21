import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { MediaReveal } from '../components/MediaReveal'
import { PageLoader } from '../components/PageLoader'
import { ProductCard } from '../components/ProductCard'
import { Reveal } from '../components/Reveal'
import { SmartImage } from '../components/SmartImage'
import { useLocalePath } from '../hooks/useLocalePath'
import { useBrand, useProducts } from '../hooks/useProducts'
import NotFoundPage from './NotFoundPage'

export default function BrandPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const { slug } = useParams<{ slug: string }>()

  const { data: brand, isPending: brandLoading, isError: brandError } =
    useBrand(slug)
  const {
    data: productsData,
    isPending: productsLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useProducts({ marque: slug, tri: 'nouveautes' })

  if (!slug) return <NotFoundPage />

  if (brandLoading) {
    return <PageLoader />
  }

  if (brandError || !brand) {
    return <NotFoundPage />
  }

  const products = productsData?.pages.flatMap((p) => p.items) ?? []

  return (
    <section className="animate-fade">
      <div className="brand-hero">
        <MediaReveal className="brand-hero-reveal">
          <SmartImage
            src={brand.coverImage || brand.logo}
            alt=""
            aspectRatio="auto"
            priority
            className="brand-hero-media"
          />
        </MediaReveal>
        <div className="brand-hero-shade" />
        <Reveal className="brand-hero-inner" variant="fade" delay={0.1}>
          <Link to={lp('/marques')} className="link-back btn-icon">
            <Icon name="arrowLeft" size={14} />
            {t('nav.brands')}
          </Link>
          <p className="eyebrow">
            {t('brands.title')}
          </p>
          <h1 className="mt-2 font-display text-5xl font-extrabold tracking-tight md:text-6xl">
            {brand.nom}
          </h1>
          <p className="mt-4 max-w-xl text-white/75">{brand.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {brand.paysOrigine && (
              <span className="pill pill-signal">
                {t('brands.origin')} · {brand.paysOrigine}
              </span>
            )}
            {!productsLoading && (
              <span className="pill">
                {products.length}
                {hasNextPage ? '+' : ''} {t('brands.products')}
              </span>
            )}
          </div>
        </Reveal>
      </div>

      <div className="page-shell">
        <Reveal className="brand-products-head" variant="fade">
          <h2 className="font-display text-2xl font-bold">
            {t('brands.products')}
          </h2>
        </Reveal>

        {productsLoading && <PageLoader />}

        {products.length > 0 && (
          <>
            <div className="product-grid">
              {products.map((product, i) => (
                <ProductCard key={product._id} product={product} index={i} />
              ))}
            </div>
            {hasNextPage && (
              <div className="load-more-wrap">
                <button
                  type="button"
                  className="btn-outline btn-icon btn-liquid"
                  disabled={isFetchingNextPage}
                  onClick={() => fetchNextPage()}
                >
                  {isFetchingNextPage
                    ? t('category.loadingMore')
                    : t('category.loadMore')}
                  {!isFetchingNextPage && (
                    <Icon name="arrowRight" size={14} className="btn-arrow" />
                  )}
                </button>
              </div>
            )}
          </>
        )}

        {!productsLoading && products.length === 0 && (
          <EmptyState icon="package" title={t('category.empty')} />
        )}
      </div>
    </section>
  )
}
