import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  addCartItemApi,
  clearCartApi,
  fetchCart,
  removeCartItemApi,
  updateCartItemApi,
} from '../lib/api'
import { ApiError } from '../lib/apiErrors'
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
  /** Erreur du dernier ajout refusé par l'API (affichée dans le drawer) */
  addError: unknown
  openDrawer: () => void
  closeDrawer: () => void
  toggleDrawer: () => void
  setFromServer: (cart: CartResponse) => void
  /**
   * Recharge le panier serveur (titres dans la langue courante, prix, stock, ids)
   * après y avoir renvoyé les lignes locales qu'il ne connaît pas.
   */
  syncWithServer: () => Promise<void>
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
    stock: i.stock,
  }))
}

const lineKey = (line: { productId: string; variantSku: string }) =>
  `${line.productId}:${line.variantSku}`

const isMissingLine = (err: unknown) =>
  err instanceof ApiError && err.code === 'CART_ITEM_NOT_FOUND'

/** Incrémenté à chaque modification : une synchro plus ancienne ne doit pas l'écraser */
let revision = 0

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      drawerOpen: false,
      isSyncing: false,
      addError: null,

      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false, addError: null }),
      toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),

      setFromServer: (cart) => set({ items: mapServerItems(cart) }),

      syncWithServer: async () => {
        const startedAt = revision
        const local = get().items
        try {
          let cart = await fetchCart()
          const known = new Set(cart.items.map(lineKey))
          for (const line of local) {
            if (known.has(lineKey(line))) continue
            const push = (quantite: number) =>
              addCartItemApi({
                productId: line.productId,
                variantSku: line.variantSku,
                quantite,
              })
            try {
              cart = await push(line.quantite).catch((err: unknown) => {
                // Stock devenu insuffisant : on garde au moins une pièce
                if (line.quantite > 1 && err instanceof ApiError && err.code === 'OUT_OF_STOCK') {
                  return push(1)
                }
                throw err
              })
            } catch (err) {
              // Produit retiré ou épuisé : la ligne disparaît avec la réponse serveur
              if (!(err instanceof ApiError)) throw err
            }
          }
          if (revision === startedAt) set({ items: mapServerItems(cart) })
        } catch {
          /* API injoignable : on garde le panier local */
        }
      },

      count: () => get().items.reduce((n, i) => n + i.quantite, 0),
      sousTotal: () =>
        get().items.reduce((n, i) => n + i.prix * i.quantite, 0),

      addItem: async (input) => {
        const qty = input.quantite ?? 1
        const previous = get().items
        revision++
        set({ addError: null })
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
        } catch (err) {
          // Refus serveur (stock…) : on annule l'ajout ; API injoignable : on garde l'état local
          if (err instanceof ApiError) {
            set({ items: previous, addError: err })
            throw err
          }
        } finally {
          set({ isSyncing: false })
        }
      },

      updateQty: async (id, quantite) => {
        if (quantite < 1) return
        const previous = get().items
        const line = previous.find((i) => i.id === id)
        revision++
        set((state) => ({
          items: state.items.map((i) =>
            i.id === id ? { ...i, quantite } : i,
          ),
        }))
        try {
          set({ isSyncing: true })
          let cart: CartResponse
          try {
            cart = await updateCartItemApi(id, quantite)
          } catch (err) {
            // Id périmé (fusion à la connexion, panier expiré) : on retrouve la ligne par variante
            if (!line || !isMissingLine(err)) throw err
            const fresh = (await fetchCart()).items.find(
              (i) => lineKey(i) === lineKey(line),
            )
            cart = fresh
              ? await updateCartItemApi(fresh._id, quantite)
              : await addCartItemApi({
                  productId: line.productId,
                  variantSku: line.variantSku,
                  quantite,
                })
          }
          set({ items: mapServerItems(cart) })
        } catch (err) {
          if (err instanceof ApiError) {
            set({ items: previous })
            throw err
          }
        } finally {
          set({ isSyncing: false })
        }
      },

      removeItem: async (id) => {
        const previous = get().items
        const line = previous.find((i) => i.id === id)
        revision++
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
        }))
        try {
          set({ isSyncing: true })
          let cart: CartResponse
          try {
            cart = await removeCartItemApi(id)
          } catch (err) {
            if (!line || !isMissingLine(err)) throw err
            cart = await fetchCart()
            const fresh = cart.items.find((i) => lineKey(i) === lineKey(line))
            if (fresh) cart = await removeCartItemApi(fresh._id)
          }
          set({ items: mapServerItems(cart) })
        } catch (err) {
          if (err instanceof ApiError) {
            set({ items: previous })
            throw err
          }
        } finally {
          set({ isSyncing: false })
        }
      },

      clear: async () => {
        revision++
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
