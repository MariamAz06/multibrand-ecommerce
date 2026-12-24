import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

/**
 * Resynchronise le panier avec l'API au chargement, au changement de langue
 * (titres traduits côté serveur) et à la connexion (fusion des paniers, nouveaux ids).
 */
export function CartSync() {
  const { i18n } = useTranslation()
  const userId = useAuthStore((s) => s.user?._id ?? null)
  const syncWithServer = useCartStore((s) => s.syncWithServer)

  useEffect(() => {
    void syncWithServer()
  }, [syncWithServer, i18n.language, userId])

  return null
}
