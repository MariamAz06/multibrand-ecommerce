import {
  useId,
  useRef,
  type ReactNode,
  type RefObject,
  type TouchEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { useModalFocus } from './useModalFocus'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  side?: 'end' | 'start' | 'bottom'
  children: ReactNode
  /** Barre d'actions fixée sous le contenu défilant */
  footer?: ReactNode
  labelledBy?: string
  closeLabel?: string
  initialFocusRef?: RefObject<HTMLElement | null>
  className?: string
}

const SWIPE_CLOSE_PX = 72

export function Drawer({
  open,
  onClose,
  title,
  side = 'end',
  children,
  footer,
  labelledBy,
  closeLabel = 'Fermer',
  initialFocusRef,
  className = '',
}: DrawerProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useModalFocus(open, panelRef, onClose, initialFocusRef)

  if (!open || typeof document === 'undefined') return null

  const onTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0]
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
  }

  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current
    const touch = e.changedTouches[0]
    touchStart.current = null
    if (!start || !touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (side === 'bottom') {
      // Ne ferme pas pendant qu'on fait défiler le contenu vers le haut
      if (dy > SWIPE_CLOSE_PX && Math.abs(dy) > Math.abs(dx) && (bodyRef.current?.scrollTop ?? 0) <= 0) {
        onClose()
      }
      return
    }
    if (Math.abs(dx) < SWIPE_CLOSE_PX || Math.abs(dx) < Math.abs(dy)) return
    const towardEnd = document.documentElement.dir === 'rtl' ? dx < 0 : dx > 0
    if ((side === 'end' && towardEnd) || (side === 'start' && !towardEnd)) onClose()
  }

  const labelId = labelledBy ?? titleId

  return createPortal(
    <div className={`ui-drawer-root ui-drawer-root--${side} is-open`} role="presentation">
      <button
        type="button"
        className="ui-drawer__backdrop"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={`ui-drawer ui-drawer--${side} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title || labelledBy ? labelId : undefined}
        tabIndex={-1}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {side === 'bottom' ? <span className="ui-drawer__grip" aria-hidden="true" /> : null}
        {title && (
          <header className="ui-drawer__header">
            <h2 id={labelId} className="ui-drawer__title">
              {title}
            </h2>
            <button type="button" className="ui-drawer__close" aria-label={closeLabel} onClick={onClose}>
              ×
            </button>
          </header>
        )}
        <div ref={bodyRef} className="ui-drawer__body">
          {children}
        </div>
        {footer ? <footer className="ui-drawer__footer">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  )
}
