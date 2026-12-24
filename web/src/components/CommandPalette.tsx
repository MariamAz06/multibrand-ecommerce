import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { OPEN_SEARCH_EVENT } from '../lib/cartEvents'

const loadDialog = () => import('./CommandPaletteDialog')
const PaletteDialog = lazy(loadDialog)

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onCustom = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_SEARCH_EVENT, onCustom)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_SEARCH_EVENT, onCustom)
    }
  }, [])

  // Préchargé quand le navigateur est inactif : l'ouverture reste instantanée
  useEffect(() => {
    if (typeof requestIdleCallback !== 'function') return
    const id = requestIdleCallback(() => void loadDialog(), { timeout: 5000 })
    return () => cancelIdleCallback(id)
  }, [])

  return open ? (
    <Suspense fallback={null}>
      <PaletteDialog onClose={close} />
    </Suspense>
  ) : null
}
