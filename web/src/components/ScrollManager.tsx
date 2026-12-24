import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { persistScrollMemory, recallEntry, rememberEntry } from '../lib/scrollMemory'

/** Le contenu (listes paginées, images) peut mettre un moment à retrouver sa hauteur */
const RESTORE_TIMEOUT_MS = 3000
const USER_INPUT_EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

function scrollToY(top: number) {
  window.scrollTo({ top, left: 0, behavior: 'instant' })
}

/**
 * Défilement entre les pages : haut de page sur une nouvelle navigation,
 * position retrouvée avec les boutons précédent / suivant du navigateur.
 */
export function ScrollManager() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const path = location.pathname + location.search
  const previousPathname = useRef<string | null>(null)
  const restoring = useRef(false)
  const cancelRestore = useRef<() => void>(() => {})

  useLayoutEffect(() => {
    const previous = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const onHide = () => persistScrollMemory()
    window.addEventListener('pagehide', onHide)
    return () => {
      history.scrollRestoration = previous
      window.removeEventListener('pagehide', onHide)
    }
  }, [])

  // Effet de layout : l'écouteur change de clé avant tout défilement provoqué par la navigation
  useLayoutEffect(() => {
    const key = location.key
    const onScroll = () => {
      if (!restoring.current) {
        rememberEntry(key, { path, y: Math.round(window.scrollY) }, { persist: false })
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      persistScrollMemory()
    }
  }, [location.key, path])

  useLayoutEffect(() => {
    const samePage = previousPathname.current === location.pathname
    previousPathname.current = location.pathname
    cancelRestore.current()

    const saved = recallEntry(location.key)
    if (navigationType === 'POP' && saved?.path === path && saved.y) {
      const target = saved.y
      const start = performance.now()
      let frame = 0
      const stop = () => {
        cancelAnimationFrame(frame)
        restoring.current = false
        for (const type of USER_INPUT_EVENTS) window.removeEventListener(type, stop)
      }
      const tick = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        scrollToY(Math.min(target, Math.max(0, max)))
        if (max >= target || performance.now() - start > RESTORE_TIMEOUT_MS) stop()
        else frame = requestAnimationFrame(tick)
      }
      restoring.current = true
      for (const type of USER_INPUT_EVENTS) {
        window.addEventListener(type, stop, { passive: true, once: true })
      }
      cancelRestore.current = stop
      tick()
      return
    }

    if (navigationType !== 'POP' && !samePage && !location.hash) scrollToY(0)
  }, [location.key, location.pathname, location.hash, navigationType, path])

  useEffect(() => () => cancelRestore.current(), [])

  return null
}
