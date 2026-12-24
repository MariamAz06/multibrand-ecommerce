import { useTranslation } from 'react-i18next'
import { formatPrice } from '../lib/format'
import { progressStyle } from '../lib/motion'
import { freeShippingProgress } from '../lib/shipping'

/** `amount` : montant soumis au seuil (après remises, comme côté API), en millimes */
export function FreeShippingProgress({ amount }: { amount: number }) {
  const { t, i18n } = useTranslation()
  const { remaining, percent } = freeShippingProgress(amount)
  const reached = remaining === 0

  return (
    <div className={`free-shipping${reached ? ' is-reached' : ''}`}>
      <p className="free-shipping-text" aria-live="polite">
        {reached
          ? t('cart.freeShippingReached')
          : t('cart.freeShippingRemaining', {
              amount: formatPrice(remaining, i18n.language),
            })}
      </p>
      <div
        className="free-shipping-track"
        role="progressbar"
        aria-label={t('cart.freeShippingProgress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="free-shipping-bar" style={progressStyle(percent / 100)} />
      </div>
    </div>
  )
}
