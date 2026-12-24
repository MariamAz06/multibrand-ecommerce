import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { useProducts } from '../hooks/useProducts'
import { formatPrice } from '../lib/format'
import { effectivePrice } from '../lib/price'
import { scrollBehavior } from '../lib/motion'
import { Icon } from './Icon'
import { MediaReveal } from './MediaReveal'
import { Reveal } from './Reveal'
import { SmartImage } from './SmartImage'

export function DropRail() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const { data, isPending } = useProducts({ tri: 'nouveautes' })
  const items = data?.pages[0]?.items.slice(0, 10) ?? []
  const scrollerRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  // Progression écrite directement en style (scaleX) : pas de rendu React pendant le défilement
  useEffect(() => {
    const el = scrollerRef.current
    const bar = barRef.current
    if (!el || !bar) return

    let frame = 0
    const update = () => {
      frame = 0
      const max = el.scrollWidth - el.clientWidth
      const progress = max > 0 ? Math.abs(el.scrollLeft) / max : 0
      bar.style.setProperty('--rail-progress', String(Math.max(progress, 0.08)))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    schedule()
    el.addEventListener('scroll', schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', schedule)
    }
  }, [items.length])

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current
    if (!el) return
    const direction = document.documentElement.dir === 'rtl' ? -1 : 1
    el.scrollBy({
      left: dir * direction * el.clientWidth * 0.72,
      behavior: scrollBehavior(),
    })
  }

  return (
    <section className="drop-rail" id="drop">
      <Reveal className="drop-rail-head" variant="fade">
        <div>
          <p className="eyebrow">{t('home.dropEyebrow')}</p>
          <h2 className="drop-rail-title">{t('home.dropTitle')}</h2>
        </div>
        <div className="drop-rail-actions">
          <div className="drop-rail-controls" role="group" aria-label={t('home.dropTitle')}>
            <button
              type="button"
              className="drop-rail-nav"
              aria-label={t('home.dropPrev')}
              aria-controls="drop-rail-products"
              onClick={() => scrollBy(-1)}
            >
              <Icon name="arrowLeft" size={16} />
            </button>
            <button
              type="button"
              className="drop-rail-nav"
              aria-label={t('home.dropNext')}
              aria-controls="drop-rail-products"
              onClick={() => scrollBy(1)}
            >
              <Icon name="arrowRight" size={16} />
            </button>
          </div>
          <Link to={lp('/femme/vetements')} className="drop-rail-link">
            {t('home.dropAll')}
          </Link>
        </div>
      </Reveal>

      <div
        ref={scrollerRef}
        id="drop-rail-products"
        className="drop-rail-scroller"
        role="list"
      >
        {isPending &&
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="drop-rail-card skeleton"
              aria-hidden="true"
            />
          ))}

        {items.map((product, i) => {
          const href = lp(`/${product.genre}/${product.type}/${product.slug}`)
          const price = effectivePrice(product)
          return (
            <Link
              key={product._id}
              to={href}
              className="drop-rail-card"
              role="listitem"
              style={{ animationDelay: `${i * 60}ms` }}
              viewTransition
            >
              <MediaReveal delay={Math.min(i, 5) * 0.05}>
                <div className="drop-rail-media">
                  {product.images[0] ? (
                    <SmartImage
                      src={product.images[0]}
                      alt={product.titre}
                      width={480}
                      height={640}
                      aspectRatio="3 / 4"
                      maxWidth={640}
                      sizes="(max-width: 768px) 45vw, 18vw"
                    />
                  ) : (
                    <div
                      className="drop-rail-image-placeholder"
                      role="img"
                      aria-label={`${product.titre}: ${t('product.photoSoon')}`}
                    >
                      <span>{product.marque}</span>
                    </div>
                  )}
                </div>
              </MediaReveal>
              <div className="drop-rail-meta">
                <p className="product-card-brand">{product.marque}</p>
                <p className="drop-rail-name">{product.titre}</p>
                <p className="drop-rail-price">{formatPrice(price)}</p>
              </div>
            </Link>
          )
        })}
      </div>

      <div className="drop-rail-progress" aria-hidden="true">
        <div ref={barRef} className="drop-rail-progress-bar" />
      </div>
    </section>
  )
}
