import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  addCartItemApi,
  clearCartApi,
  removeCartItemApi,
  updateCartItemApi,
} from '../lib/api'
import type { CartItem, CartResponse, Genre, ProductType } from '../types'

interface AddInput {
  productId: string
  variantSku: string
  quantite?: number
  taille: string
  couleur: string
  prix: number
  titre: string
  slug: string
  image?: string | null
  genre: Genre
  type: ProductType
  marque: string
}

interface CartState {
  items: CartItem[]
  drawerOpen: boolean
  isSyncing: boolean
  openDrawer: () => void
  closeDrawer: () => void
  toggleDrawer: () => void
  setFromServer: (cart: CartResponse) => void
  addItem: (input: AddInput) => Promise<void>
  updateQty: (id: string, quantite: number) => Promise<void>
  removeItem: (id: string) => Promise<void>
  clear: () => Promise<void>
  count: () => number
  sousTotal: () => number
}

function mapServerItems(cart: CartResponse): CartItem[] {
  return cart.items.map((i) => ({
    id: i._id,
    productId: i.productId,
    variantSku: i.variantSku,
    quantite: i.quantite,
    taille: i.taille,
    couleur: i.couleur,
    prix: i.prix,
    titre: i.titre,
    slug: i.slug,
    image: i.image,
    genre: i.genre,
    type: i.type,
    marque: i.marque,
  }))
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      drawerOpen: false,
      isSyncing: false,

      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
      toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),

      setFromServer: (cart) => set({ items: mapServerItems(cart) }),

      count: () => get().items.reduce((n, i) => n + i.quantite, 0),
      sousTotal: () =>
        get().items.reduce((n, i) => n + i.prix * i.quantite, 0),

      addItem: async (input) => {
        const qty = input.quantite ?? 1
        // Optimistic local
        set((state) => {
          const existing = state.items.find(
            (i) =>
              i.productId === input.productId &&
              i.variantSku === input.variantSku,
          )
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.id === existing.id
                  ? { ...i, quantite: i.quantite + qty }
                  : i,
              ),
              drawerOpen: true,
            }
          }
          return {
            items: [
              ...state.items,
              {
                id: crypto.randomUUID(),
                productId: input.productId,
                variantSku: input.variantSku,
                quantite: qty,
                taille: input.taille,
                couleur: input.couleur,
                prix: input.prix,
                titre: input.titre,
                slug: input.slug,
                image: input.image,
                genre: input.genre,
                type: input.type,
                marque: input.marque,
              },
            ],
            drawerOpen: true,
          }
        })

        try {
          set({ isSyncing: true })
          const cart = await addCartItemApi({
            productId: input.productId,
            variantSku: input.variantSku,
            quantite: qty,
          })
          set({ items: mapServerItems(cart) })
        } catch {
          /* garde l'état local si API indispo */
        } finally {
          set({ isSyncing: false })
        }
      },

      updateQty: async (id, quantite) => {
        if (quantite < 1) return
        set((state) => ({
          items: state.items.map((i) =>
            i.id === id ? { ...i, quantite } : i,
          ),
        }))
        try {
          set({ isSyncing: true })
          const cart = await updateCartItemApi(id, quantite)
          set({ items: mapServerItems(cart) })
        } catch {
          /* local ok */
        } finally {
          set({ isSyncing: false })
        }
      },

      removeItem: async (id) => {
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        }))
        try {
          set({ isSyncing: true })
          const cart = await removeCartItemApi(id)
          set({ items: mapServerItems(cart) })
        } catch {
          /* local ok */
        } finally {
          set({ isSyncing: false })
        }
      },

      clear: async () => {
        set({ items: [] })
        try {
          await clearCartApi()
        } catch {
          /* ignore */
        }
      },
    }),
    {
      name: 'boutique_cart',
      partialize: (s) => ({ items: s.items }),
    },
  ),
)
