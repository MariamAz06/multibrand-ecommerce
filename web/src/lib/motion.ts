import type { CSSProperties } from 'react'

/** Barre de progression animée en transform (scaleX) plutôt qu'en largeur : `ratio` entre 0 et 1 */
export function progressStyle(ratio: number): CSSProperties {
  return { '--progress': Math.min(1, Math.max(0, ratio)) } as CSSProperties
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Défilement programmatique : instantané si l'utilisateur limite les animations */
export function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? 'auto' : 'smooth'
}
