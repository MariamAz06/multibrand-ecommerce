import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  fetchMe,
  loginApi,
  logoutApi,
  registerApi,
  updateProfileApi,
} from '../lib/api'
import { ApiError } from '../lib/apiErrors'
import type { User } from '../types'
import { useCartStore } from './cartStore'

interface AuthState {
  user: User | null
  /** Session verified against /auth/me (or login/register completed) */
  hydrated: boolean
  setUser: (user: User | null) => void
  bootstrap: () => Promise<void>
  login: (email: string, password: string) => Promise<User>
  register: (input: {
    email: string
    password: string
    nom: string
    telephone?: string
  }) => Promise<User>
  logout: () => Promise<void>
  updateProfile: (input: { nom?: string; telephone?: string }) => Promise<User>
}

let bootstrapPromise: Promise<void> | null = null

function waitForPersistHydration(timeoutMs = 800): Promise<void> {
  if (useAuthStore.persist.hasHydrated()) return Promise.resolve()

  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer)
      unsub()
      resolve()
    }
    const unsub = useAuthStore.persist.onFinishHydration(finish)
    const timer = window.setTimeout(finish, timeoutMs)
    if (useAuthStore.persist.hasHydrated()) finish()
  })
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      hydrated: false,

      setUser: (user) => set({ user }),

      bootstrap: async () => {
        if (get().hydrated) return
        if (bootstrapPromise) return bootstrapPromise

        bootstrapPromise = (async () => {
          try {
            await waitForPersistHydration()
            const { user } = await fetchMe()
            // `user: null` = pas de session valide (cookie absent ou expiré)
            set({ user: user ?? null, hydrated: true })
          } catch (err) {
            // Session refusée (401/403) : on se déconnecte. Réseau ou 5xx : on garde
            // l'utilisateur persisté pour ne pas déconnecter sur une simple coupure.
            const rejected =
              err instanceof ApiError && (err.status === 401 || err.status === 403)
            set((s) => ({ user: rejected ? null : s.user, hydrated: true }))
          } finally {
            bootstrapPromise = null
          }
        })()

        return bootstrapPromise
      },

      login: async (email, password) => {
        const { user } = await loginApi({
          email: email.trim(),
          password,
        })
        set({ user, hydrated: true })
        return user
      },

      register: async (input) => {
        const { user } = await registerApi({
          ...input,
          email: input.email.trim(),
          nom: input.nom.trim(),
        })
        set({ user, hydrated: true })
        return user
      },

      logout: async () => {
        try {
          await logoutApi()
        } finally {
          set({ user: null, hydrated: true })
          // Appareil partagé : le panier du compte ne doit pas rester visible après déconnexion
          await useCartStore.getState().clear()
        }
      },

      updateProfile: async (input) => {
        const { user } = await updateProfileApi(input)
        set({ user })
        return user
      },
    }),
    {
      name: 'boutique_auth',
      partialize: (s) => ({ user: s.user }),
    },
  ),
)
