import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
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
    let io: IntersectionObserver | null = null
    let done = false
    const show = () => {
      if (done) return
      done = true
      setVisible(true)
      io?.disconnect()
    }

    // Sans élément, on affiche au prochain tick ; sinon filet de sécurité
    const fallback = window.setTimeout(show, el ? 1200 : 0)

    if (el) {
      // Déjà dans le viewport au montage : affichage dès la première frame
      const rect = el.getBoundingClientRect()
      const raf =
        rect.top < window.innerHeight && rect.bottom > 0
          ? window.requestAnimationFrame(show)
          : 0
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) show()
        },
        { rootMargin, threshold: 0.01 },
      )
      io.observe(el)
      return () => {
        io?.disconnect()
        window.cancelAnimationFrame(raf)
        window.clearTimeout(fallback)
      }
    }

    return () => window.clearTimeout(fallback)
  }, [rootMargin, visible])

  return { ref, visible }
}
