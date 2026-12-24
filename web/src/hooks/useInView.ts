import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/motion'

const FALLBACK_MS = 1200

/**
 * Filet de sécurité partagé : un seul minuteur pour tous les éléments en attente.
 * Ils sont affichés dans la même tâche, donc en un seul rendu React groupé
 * (un minuteur par carte provoquait autant de rendus successifs).
 */
const pending = new Set<() => void>()
let fallbackTimer = 0

function scheduleFallback(show: () => void) {
  pending.add(show)
  if (!fallbackTimer) {
    fallbackTimer = window.setTimeout(() => {
      fallbackTimer = 0
      const due = [...pending]
      pending.clear()
      for (const fn of due) fn()
    }, FALLBACK_MS)
  }
  return () => {
    pending.delete(show)
  }
}

/** Active une classe une fois l’élément visible — jamais bloqué invisible */
export function useInView<T extends HTMLElement>(
  rootMargin = '0px 0px -4% 0px',
) {
  const ref = useRef<T | null>(null)
  const [visible, setVisible] = useState(prefersReducedMotion)

  useEffect(() => {
    if (visible) return
    const el = ref.current
    if (!el) {
      const timer = window.setTimeout(() => setVisible(true), 0)
      return () => window.clearTimeout(timer)
    }

    let done = false
    const show = () => {
      if (done) return
      done = true
      setVisible(true)
      io.disconnect()
    }
    // La première notification (frame suivante) couvre aussi l'élément déjà visible au montage,
    // sans lecture de géométrie qui forcerait un layout pendant le rendu
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) show()
      },
      { rootMargin, threshold: 0.01 },
    )
    io.observe(el)
    const cancelFallback = scheduleFallback(show)
    return () => {
      io.disconnect()
      cancelFallback()
    }
  }, [rootMargin, visible])

  return { ref, visible }
}
