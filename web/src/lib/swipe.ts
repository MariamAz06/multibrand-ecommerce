export const SWIPE_THRESHOLD_PX = 40

/**
 * Pas de navigation pour un glissement horizontal : 1 = image suivante,
 * -1 = précédente, 0 = ignoré (trop court ou plutôt vertical, donc un scroll).
 * En RTL, la suite des images est à gauche : glisser vers la droite avance.
 */
export function swipeStep(
  dx: number,
  dy: number,
  dir: 'ltr' | 'rtl',
  threshold = SWIPE_THRESHOLD_PX,
): -1 | 0 | 1 {
  if (Math.abs(dx) < threshold || Math.abs(dx) <= Math.abs(dy)) return 0
  const towardStart = dx < 0
  if (dir === 'rtl') return towardStart ? -1 : 1
  return towardStart ? 1 : -1
}

/** Index suivant en boucle */
export function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0
  return ((index % length) + length) % length
}
