import { useEffect, useId, useRef, useState, type TouchEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { formatPrice } from '../lib/format'
import { calcShipping, SHIPPING_FREE_THRESHOLD } from '../lib/shipping'
import { useCartStore } from '../store/cartStore'
import { Icon } from './Icon'
import { SmartImage } from './SmartImage'

export function CartDrawer() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const touchStartX = useRef<number | null>(null)
  const [coupon, setCoupon] = useState(
    () => sessionStorage.getItem('pourl_coupon') ?? '',
  )
  const [couponSaved, setCouponSaved] = useState(false)
  const {
    items,
    drawerOpen,
    closeDrawer,
    updateQty,
    removeItem,
    sousTotal,
  } = useCartStore()

  const sub = sousTotal()
  const hasItems = items.length > 0
  const shipping = hasItems ? calcShipping(sub) : 0
  const total = sub + shipping
  const progress = Math.min(
    100,
    Math.round((sub / SHIPPING_FREE_THRESHOLD) * 100),
  )

  useEffect(() => {
    if (!drawerOpen) return
    const prev = document.activeElement as HTMLElement | null
    const tmr = window.setTimeout(() => closeRef.current?.focus(), 30)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeDrawer()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    const onFocusIn = (e: FocusEvent) => {
      if (
        panelRef.current &&
        e.target instanceof Node &&
        !panelRef.current.contains(e.target)
      ) {
        closeRef.current?.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocusIn)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      window.clearTimeout(tmr)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocusIn)
      document.body.style.overflow = prevOverflow
      prev?.focus?.()
    }
  }, [drawerOpen, closeDrawer])

  if (!drawerOpen) return null

  return (
    <div className="cart-drawer-root" role="presentation">
      <button
        type="button"
        className="cart-drawer-backdrop"
        aria-label={t('cart.close')}
        onClick={closeDrawer}
      />
      <aside
        ref={panelRef}
        className="cart-drawer-panel animate-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onTouchStart={(e: TouchEvent) => {
          touchStartX.current = e.touches[0]?.clientX ?? null
        }}
        onTouchEnd={(e: TouchEvent) => {
          if (touchStartX.current == null) return
          const end = e.changedTouches[0]?.clientX ?? touchStartX.current
          const delta = end - touchStartX.current
          const rtl = document.documentElement.dir === 'rtl'
          if (!rtl && delta > 72) closeDrawer()
          if (rtl && delta < -72) closeDrawer()
          touchStartX.current = null
        }}
      >
        <div className="cart-drawer-head">
          <div>
            <p className="eyebrow !text-[var(--color-signal)]">
              {t('cart.eyebrow')}
            </p>
            <h2 id={titleId} className="font-display text-xl font-bold mt-1">
              {t('cart.title')}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="cart-drawer-close"
            onClick={closeDrawer}
            aria-label={t('cart.close')}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {!hasItems ? (
            <div className="cart-drawer-empty">
              <div className="empty-panel-icon" aria-hidden="true">
                <Icon name="bag" size={36} className="ui-icon--draw-slow" />
              </div>
              <p className="empty-panel-title">{t('cart.empty')}</p>
              <p className="empty-panel-body">{t('cart.emptyHint')}</p>
              <Link
                to={lp('/femme/vetements')}
                className="btn-primary mt-4 inline-flex btn-icon"
                onClick={closeDrawer}
              >
                <Icon name="spark" size={16} />
                {t('cart.discoverNew')}
              </Link>
            </div>
          ) : (
            <ul className="cart-drawer-list">
              {items.map((item) => (
                <li key={item.id} className="cart-drawer-item">
                  <SmartImage
                    src={item.image}
                    alt=""
                    className="cart-drawer-thumb"
                    aspectRatio="4 / 5"
                    width={72}
                    height={90}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-semibold leading-snug">
                      {item.titre}
                    </p>
                    <p className="text-xs text-soft">
                      {item.taille} · {item.couleur}
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {formatPrice(item.prix * item.quantite)}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label="−"
                        onClick={() =>
                          void updateQty(
                            item.id,
                            Math.max(1, item.quantite - 1),
                          )
                        }
                      >
                        <Icon name="minus" size={12} />
                      </button>
                      <span className="text-sm tabular-nums">
                        {item.quantite}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label="+"
                        onClick={() =>
                          void updateQty(item.id, item.quantite + 1)
                        }
                      >
                        <Icon name="plus" size={12} />
                      </button>
                      <button
                        type="button"
                        className="ms-auto text-xs text-soft underline min-h-11"
                        onClick={() => void removeItem(item.id)}
                      >
                        {t('cart.remove')}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {hasItems ? (
          <div className="cart-drawer-foot">
            <form
              className="cart-coupon-row"
              onSubmit={(e) => {
                e.preventDefault()
                const code = coupon.trim().toUpperCase()
                if (code) sessionStorage.setItem('pourl_coupon', code)
                else sessionStorage.removeItem('pourl_coupon')
                setCouponSaved(true)
                window.setTimeout(() => setCouponSaved(false), 2500)
              }}
            >
              <input
                type="text"
                className="field-input text-sm"
                placeholder={t('checkout.coupon')}
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                autoComplete="off"
              />
              <button type="submit" className="btn-outline btn-sm">
                {t('filters.apply', { defaultValue: 'OK' })}
              </button>
            </form>
            {couponSaved ? (
              <p className="text-xs text-soft mb-2" role="status">
                {t('checkout.couponHint')}
              </p>
            ) : null}
            <p className="cart-drawer-shipping-estimate text-xs text-soft mb-2">
              {shipping === 0
                ? t('cart.shippingFree')
                : t('cart.shippingHint', {
                    amount: formatPrice(SHIPPING_FREE_THRESHOLD),
                  })}{' '}
              · {t('cart.shipping')}:{' '}
              {shipping === 0
                ? t('cart.shippingFree')
                : formatPrice(shipping)}
            </p>
            <div className="shipping-progress">
              <div
                className="shipping-progress-bar"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-soft">
              {shipping === 0
                ? t('cart.shippingFree')
                : t('cart.shippingHint', {
                    amount: formatPrice(SHIPPING_FREE_THRESHOLD),
                  })}
            </p>
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-soft">{t('cart.subtotal')}</span>
              <span className="font-semibold">{formatPrice(sub)}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm">
              <span className="text-soft">{t('cart.shipping')}</span>
              <span className="font-semibold">
                {shipping === 0
                  ? t('cart.shippingFree')
                  : formatPrice(shipping)}
              </span>
            </div>
            <div className="cart-summary-total">
              <span>{t('cart.total')}</span>
              <span>{formatPrice(total)}</span>
            </div>
            <Link
              to={lp('/checkout')}
              className="btn-primary mt-5 w-full btn-icon"
              onClick={closeDrawer}
            >
              {t('cart.checkout')}
              <Icon name="arrowRight" size={16} className="btn-arrow" />
            </Link>
            <Link
              to={lp('/panier')}
              className="btn-outline mt-2 w-full"
              onClick={closeDrawer}
            >
              {t('cart.viewCart')}
            </Link>
          </div>
        ) : null}
      </aside>
    </div>
  )
}
