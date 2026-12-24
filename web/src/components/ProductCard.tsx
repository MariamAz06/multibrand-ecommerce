import { memo, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { Link } from 'react-router-dom'
import { useInView } from '../hooks/useInView'
import { useLocalePath } from '../hooks/useLocalePath'
import { emitCartAdded } from '../lib/cartEvents'
import { prefetchProductRoute } from '../lib/prefetch'
import { toggleFavoriteApi } from '../lib/api'
import { colorToSwatch } from '../lib/colorSwatch'
import { formatPrice } from '../lib/format'
import { isNewProduct } from '../lib/isNewProduct'
import { effectivePrice, isOnPromo } from '../lib/price'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import type { ProductCard as ProductCardType } from '../types'
import { Icon } from './Icon'
import { SmartImage } from './SmartImage'
import { Stars } from './StarRating'

interface Props {
  product: ProductCardType
  index?: number
}

/** Mémoïsée : une grille ne re-rend que les cartes dont le produit change */
export const ProductCard = memo(function ProductCard({ product, index = 0 }: Props) {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const { ref, visible } = useInView<HTMLElement>()
  const addItem = useCartStore((s) => s.addItem)
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)

  const [quickOpen, setQuickOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [slide, setSlide] = useState(0)

  const href = lp(`/${product.genre}/${product.type}/${product.slug}`)
  const price = effectivePrice(product)
  const onPromo = isOnPromo(product)
  const isNew = isNewProduct(product.createdAt)
  const couleurs = product.couleurs?.length
    ? product.couleurs
    : [...new Set((product.variantes ?? []).map((v) => v.couleur))]
  const variantes = product.variantes ?? []
  const available = variantes.filter((v) => v.stock > 0)
  const images = product.images.filter(Boolean)
  const primary = images[0]
  const secondary = images[1]
  const isFav = Boolean(user?.favoris.includes(product._id))

  const onHoverLink = () => prefetchProductRoute(product.slug)

  const onQuickAdd = async (sku: string) => {
    const v = variantes.find((x) => x.sku === sku)
    if (!v) return
    setAdding(true)
    try {
      await addItem({
        productId: product._id,
        variantSku: v.sku,
        taille: v.taille,
        couleur: v.couleur,
        prix: price,
        titre: product.titre,
        slug: product.slug,
        image: primary,
        genre: product.genre,
        type: product.type,
        marque: product.marque,
        quantite: 1,
      })
      setQuickOpen(false)
      emitCartAdded({ titre: product.titre })
    } catch {
      /* le drawer, ouvert par l'ajout, affiche l'erreur du store */
    } finally {
      setAdding(false)
    }
  }

  const onQuickBtnClick = () => {
    if (available.length === 1) {
      void onQuickAdd(available[0]!.sku)
      return
    }
    setQuickOpen(true)
  }

  const onFav = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) return
    void toggleFavoriteApi(product._id).then((res) => {
      setUser({ ...user, favoris: res.favoris })
    })
  }

  return (
    <article
      ref={ref}
      className={`product-card group reveal${visible ? ' is-in' : ''}`}
      style={{ transitionDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <div className="product-card-media-wrap">
        <Link
          to={href}
          className="product-card-media"
          onMouseEnter={onHoverLink}
          onFocus={onHoverLink}
          onTouchStart={() => {
            if (secondary) setSlide((s) => (s === 0 ? 1 : 0))
          }}
        >
          {primary ? (
            <SmartImage
              src={primary}
              alt={product.titre}
              width={600}
              height={800}
              aspectRatio="3 / 4"
              maxWidth={800}
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
              className={`product-card-img is-primary${slide === 0 ? ' is-shown' : ''}`}
              imgClassName="product-card-photo"
            />
          ) : (
            <div
              className="product-card-image-placeholder"
              role="img"
              aria-label={`${product.titre}: ${t('product.photoSoon')}`}
            >
              <span aria-hidden="true">PL</span>
            </div>
          )}
          {secondary ? (
            <SmartImage
              src={secondary}
              alt=""
              width={600}
              height={800}
              aspectRatio="3 / 4"
              maxWidth={800}
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
              className={`product-card-img is-secondary${slide === 1 ? ' is-shown' : ''}`}
              imgClassName="product-card-photo"
            />
          ) : null}
          <span className="product-card-badges">
            {onPromo ? (
              <span className="product-card-flag">{t('filters.promo')}</span>
            ) : null}
            {isNew ? (
              <span className="product-card-flag product-card-flag--new">
                {t('product.new')}
              </span>
            ) : null}
          </span>
          <span className="product-card-cta">
            <Icon name="eye" size={14} />
            {t('product.view')}
          </span>
        </Link>

        {user ? (
          <button
            type="button"
            className={`product-card-fav${isFav ? ' is-on' : ''}`}
            aria-label={
              isFav ? t('product.unfavorite') : t('product.favorite')
            }
            aria-pressed={isFav}
            onClick={onFav}
          >
            <Icon
              name={isFav ? 'heartFill' : 'heart'}
              size={16}
              className={`fav-heart${isFav ? ' is-on' : ''}`}
            />
          </button>
        ) : (
          <Link
            to={lp('/connexion')}
            className="product-card-fav"
            aria-label={`${t('product.favorite')} — ${t('nav.login')}`}
            title={t('product.favorite')}
          >
            <Icon name="heart" size={16} />
          </Link>
        )}

        {available.length > 0 ? (
          <div className="product-card-quick">
            {!quickOpen ? (
              <button
                type="button"
                className="product-card-quick-btn"
                aria-expanded={quickOpen}
                onClick={onQuickBtnClick}
              >
                <Icon name="plus" size={14} />
                {t('product.quickAdd')}
              </button>
            ) : (
              <div className="product-card-sizes" role="list">
                {available.map((v) => (
                  <button
                    key={v.sku}
                    type="button"
                    role="listitem"
                    className="product-card-size"
                    disabled={adding}
                    onClick={() => void onQuickAdd(v.sku)}
                  >
                    {v.taille}
                  </button>
                ))}
                <button
                  type="button"
                  className="product-card-size is-cancel"
                  onClick={() => setQuickOpen(false)}
                  aria-label={t('cart.close')}
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="product-card-meta">
        <div className="product-card-copy min-w-0">
          <p className="product-card-brand">{product.marque}</p>
          <Link
            to={href}
            className="product-card-title"
            onMouseEnter={onHoverLink}
            onFocus={onHoverLink}
          >
            {product.titre}
          </Link>
          {(product.nbAvis ?? 0) > 0 ? (
            <p className="product-card-rating">
              <Stars value={product.noteMoyenne ?? 0} size={12} />
              <span className="text-soft text-xs">({product.nbAvis})</span>
            </p>
          ) : null}
          <div className="product-card-prices">
            <p className="product-card-price">{formatPrice(price)}</p>
            {onPromo ? (
              <p className="product-card-price-old">{formatPrice(product.prix)}</p>
            ) : null}
          </div>
          {couleurs.length > 0 ? (
            <ul className="product-card-swatches" aria-label={t('product.colors')}>
              {couleurs.slice(0, 5).map((c) => {
                const name = colorLabel(t, c)
                return (
                  <li key={c}>
                    <span
                      className="product-card-swatch"
                      style={{ background: colorToSwatch(c) }}
                      title={name}
                      role="img"
                      aria-label={t('product.colorName', { name })}
                    />
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </article>
  )
})
