import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '../lib/apiErrors'
import { useCartStore } from '../store/cartStore'
import type { CartItem } from '../types'
import { Icon } from './Icon'

/** Quantité + retrait d'une ligne : boutons bloqués pendant l'appel API, erreur annoncée */
export function CartLineControls({ item }: { item: CartItem }) {
  const { t } = useTranslation()
  const updateQty = useCartStore((s) => s.updateQty)
  const removeItem = useCartStore((s) => s.removeItem)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const stock = item.stock
  const atStock = stock !== undefined && item.quantite >= stock
  const overStock = stock !== undefined && item.quantite > stock

  const run = async (action: () => Promise<void>) => {
    setPending(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(apiErrorMessage(err, t, 'cart.updateError'))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="cart-line-controls">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="qty-btn"
          aria-label={t('cart.decrease', { title: item.titre })}
          disabled={pending || item.quantite <= 1}
          onClick={() => void run(() => updateQty(item.id, item.quantite - 1))}
        >
          <Icon name="minus" size={12} />
        </button>
        <span className="text-sm tabular-nums" aria-live="polite">
          {item.quantite}
        </span>
        <button
          type="button"
          className="qty-btn"
          aria-label={t('cart.increase', { title: item.titre })}
          disabled={pending || atStock}
          onClick={() => void run(() => updateQty(item.id, item.quantite + 1))}
        >
          <Icon name="plus" size={12} />
        </button>
        <button
          type="button"
          className="ms-auto min-h-11 text-xs text-soft underline"
          aria-label={t('cart.removeItem', { title: item.titre })}
          disabled={pending}
          onClick={() => void run(() => removeItem(item.id))}
        >
          {t('cart.remove')}
        </button>
      </div>
      <p className="cart-line-error" role="alert">
        {error ??
          (overStock
            ? stock === 0
              ? t('product.variantSoldOut')
              : t('product.lowStock', { count: stock })
            : null)}
      </p>
    </div>
  )
}
