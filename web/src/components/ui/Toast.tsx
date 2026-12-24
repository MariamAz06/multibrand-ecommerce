import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ToastContext as Ctx, type ToastItem } from './toast-context'

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t: translate } = useTranslation()
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (toast: Omit<ToastItem, 'id'> & { id?: string }) => {
      const id = toast.id ?? `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setItems((prev) => [...prev, { ...toast, id }])
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <Ctx.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="ui-toast-region" aria-live="polite" aria-relevant="additions">
            {items.map((t) => (
              <div
                key={t.id}
                className={`ui-toast ui-toast--${t.tone ?? 'info'}`}
                role="status"
              >
                <div className="ui-toast__body">
                  <strong>{t.title}</strong>
                  {t.description && <p>{t.description}</p>}
                </div>
                <button
                  type="button"
                  className="ui-toast__close"
                  aria-label={translate('common.close')}
                  onClick={() => dismiss(t.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </Ctx.Provider>
  )
}
