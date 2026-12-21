import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { CART_ADDED_EVENT } from '../lib/cartEvents'
import { useToast } from './ui'

/** Toasts add-to-cart when ToastProvider is mounted (Layout only). */
export function CartAddedListener() {
  const { t } = useTranslation()
  const { push } = useToast()

  useEffect(() => {
    const onAdded = (e: Event) => {
      const titre = (e as CustomEvent<{ titre?: string }>).detail?.titre
      push({
        title: t('product.added'),
        description: titre,
        tone: 'success',
      })
    }
    window.addEventListener(CART_ADDED_EVENT, onAdded)
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdded)
  }, [push, t])

  return null
}