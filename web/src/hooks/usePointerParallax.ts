import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../lib/motion'

/** Déplace légèrement un élément selon la position du pointeur (une écriture par frame au plus) */
export function usePointerParallax<T extends HTMLElement>(strength = 18) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) return
    if (window.matchMedia('(pointer: coarse)').matches) return

    let frame = 0
    let x = 0
    let y = 0
    const apply = () => {
      frame = 0
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.12)`
    }
    const onMove = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth - 0.5) * strength
      y = (e.clientY / window.innerHeight - 0.5) * strength
      if (!frame) frame = requestAnimationFrame(apply)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [strength])

  return ref
}
