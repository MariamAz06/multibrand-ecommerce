import { useCartStore } from '../store/cartStore'

/** Nombre total d'unités dans le panier */
export function useCartCount(): number {
  return useCartStore((state) =>
    state.items.reduce((n, item) => n + item.quantite, 0),
  )
}
