import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { Link } from 'react-router-dom'
import { CartLineControls } from '../components/CartLineControls'
import { EmptyState } from '../components/EmptyState'
import { FreeShippingProgress } from '../components/FreeShippingProgress'
import { Icon } from '../components/Icon'
import { Magnetic } from '../components/Magnetic'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { SmartImage } from '../components/SmartImage'
import { useLocalePath } from '../hooks/useLocalePath'
import { formatPrice } from '../lib/format'
import { calcShipping } from '../lib/shipping'
import { useCartStore } from '../store/cartStore'

export default function CartPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const { items, sousTotal, count } = useCartStore()
  const sub = sousTotal()
  const shipping = calcShipping(sub)
  const total = sub + shipping

  return (
    <section className="page-shell animate-fade cart-page">
      <PageMasthead
        eyebrow={t('cart.eyebrow')}
        title={t('cart.title')}
        lead={t('cart.lead')}
        stamp={t('cart.stamp')}
        meta={
          items.length > 0 ? (
            <span className="pill pill-ink">
              {t('cart.itemCount', { count: count() })} · {formatPrice(sub)}
            </span>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon="bag"
          title={t('cart.empty')}
          body={t('cart.lead')}
          action={
            <Link
              to={lp('/femme/vetements')}
              className="btn-primary mt-2 inline-flex btn-icon btn-liquid"
            >
              <Icon name="spark" size={16} />
              {t('cart.discoverNew')}
            </Link>
          }
        />
      ) : (
        <div className="cart-layout">
          <Reveal as="ul" className="cart-page-list surface" variant="fade">
            {items.map((item) => (
              <li key={item.id} className="cart-page-row">
                <Link
                  to={lp(`/${item.genre}/${item.type}/${item.slug}`)}
                  className="cart-page-thumb-wrap"
                >
                  <SmartImage
                    src={item.image}
                    alt=""
                    className="cart-page-thumb"
                    aspectRatio="4 / 5"
                    width={128}
                    height={160}
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="product-card-brand">{item.marque}</p>
                  <Link
                    to={lp(`/${item.genre}/${item.type}/${item.slug}`)}
                    className="font-display text-lg font-semibold leading-snug"
                  >
                    {item.titre}
                  </Link>
                  <p className="mt-1 text-sm text-soft">
                    {item.taille} · {colorLabel(t, item.couleur)}
                  </p>
                  <p className="mt-2 font-display font-bold">
                    {formatPrice(item.prix * item.quantite)}
                  </p>
                  <div className="mt-3">
                    <CartLineControls item={item} />
                  </div>
                </div>
              </li>
            ))}
          </Reveal>

          <Reveal as="aside" className="cart-summary" variant="fade" delay={0.1}>
            <h2 className="eyebrow !text-[var(--color-ink)]">{t('cart.summary')}</h2>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-soft">{t('cart.subtotal')}</span>
                <span className="font-semibold">{formatPrice(sub)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-soft">{t('cart.shipping')}</span>
                <span className="font-semibold">
                  {shipping === 0
                    ? t('cart.shippingFree')
                    : t('checkout.shippingFrom', { amount: formatPrice(shipping) })}
                </span>
              </div>
              <FreeShippingProgress amount={sub} />
              <div className="cart-summary-total">
                <span>{t('cart.total')}</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>
            <Magnetic strength={0.18}>
              <Link
                to={lp('/checkout')}
                className="btn-primary mt-6 w-full btn-icon btn-liquid"
              >
                {t('cart.checkout')}
                <Icon name="arrowRight" size={16} className="btn-arrow" />
              </Link>
            </Magnetic>
            <Link
              to={lp('/femme/vetements')}
              className="btn-outline mt-2 w-full btn-icon"
            >
              {t('cart.continueShopping')}
            </Link>
          </Reveal>
        </div>
      )}
    </section>
  )
}
