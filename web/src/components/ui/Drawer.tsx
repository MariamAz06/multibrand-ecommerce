import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type TouchEvent,
} from 'react'
import { createPortal } from 'react-dom'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  side?: 'end' | 'start' | 'bottom'
  children: ReactNode
  labelledBy?: string
}

export function Drawer({
  open,
  onClose,
  title,
  side = 'end',
  children,
  labelledBy,
}: DrawerProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const touchStart = useRef<number | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open || typeof document === 'undefined') return null

  const onTouchStart = (e: TouchEvent) => {
    touchStart.current = e.touches[0]?.clientX ?? null
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (touchStart.current == null) return
    const end = e.changedTouches[0]?.clientX ?? touchStart.current
    const delta = end - touchStart.current
    const rtl = document.documentElement.dir === 'rtl'
    const closing =
      side === 'end'
        ? rtl
          ? delta < -60
          : delta > 60
        : side === 'start'
          ? rtl
            ? delta > 60
            : delta < -60
          : false
    if (side === 'bottom') {
      const y0 = touchStart.current
      const y1 = e.changedTouches[0]?.clientY ?? y0
      if (y1 - (e as unknown as { _y0?: number })._y0! > 80) onClose()
    } else if (closing) onClose()
    touchStart.current = null
  }

  return createPortal(
    <div
      className={`ui-drawer-root ui-drawer-root--${side}${open ? ' is-open' : ''}`}
      role="presentation"
    >
      <button
        type="button"
        className="ui-drawer__backdrop"
        aria-label="Fermer"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={`ui-drawer ui-drawer--${side}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? (labelledBy ?? titleId) : undefined}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {title && (
          <header className="ui-drawer__header">
            <h2 id={labelledBy ?? titleId} className="ui-drawer__title">
              {title}
            </h2>
            <button
              type="button"
              className="ui-drawer__close"
              aria-label="Fermer"
              onClick={onClose}
            >
              ×
            </button>
          </header>
        )}
        <div className="ui-drawer__body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
