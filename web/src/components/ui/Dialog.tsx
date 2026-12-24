import {
  useId,
  useRef,
  type ReactNode,
  type MouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { useModalFocus } from './useModalFocus'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  footer?: ReactNode
  labelledBy?: string
  size?: 'md' | 'lg'
  closeLabel?: string
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  labelledBy,
  size = 'md',
  closeLabel = 'Fermer',
}: DialogProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useModalFocus(open, panelRef, onClose)

  if (!open || typeof document === 'undefined') return null

  const onBackdrop = (e: MouseEvent) => {
    if (e.target === e.currentTarget) onClose()
  }

  return createPortal(
    <div className="ui-dialog-root" role="presentation" onMouseDown={onBackdrop}>
      <div
        ref={panelRef}
        className={`ui-dialog${size === 'lg' ? ' ui-dialog--lg' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy ?? titleId}
        tabIndex={-1}
      >
        <header className="ui-dialog__header">
          <h2 id={labelledBy ?? titleId} className="ui-dialog__title">
            {title}
          </h2>
          <button
            type="button"
            className="ui-dialog__close"
            aria-label={closeLabel}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="ui-dialog__body">{children}</div>
        {footer && <footer className="ui-dialog__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
