/** View Transitions API avec repli sans animation. */
export function withViewTransition(update: () => void) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> }
  }
  if (!reduced && typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(update)
    return
  }
  update()
}
