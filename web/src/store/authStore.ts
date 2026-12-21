import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  fetchMe,
  loginApi,
  logoutApi,
  registerApi,
  updateProfileApi,
} from '../lib/api'
import type { User } from '../types'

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
            set({ user, hydrated: true })
          } catch {
            set({ user: null, hydrated: true })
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
