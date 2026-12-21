import { useEffect, useRef } from 'react'

/** Déplace légèrement un élément selon la position du pointeur */
export function usePointerParallax<T extends HTMLElement>(strength = 18) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (window.matchMedia('(pointer: coarse)').matches) return

    const onMove = (e: PointerEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * strength
      const y = (e.clientY / window.innerHeight - 0.5) * strength
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.12)`
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [strength])

  return ref
}
