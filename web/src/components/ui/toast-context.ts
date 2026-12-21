import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  id: string
  title: string
  description?: string
  tone?: ToastTone
}

export interface ToastCtx {
  push: (toast: Omit<ToastItem, 'id'> & { id?: string }) => void
  dismiss: (id: string) => void
}

export const ToastContext = createContext<ToastCtx | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
