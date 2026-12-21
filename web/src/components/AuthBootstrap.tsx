import { useEffect } from 'react'
import { useAuthStore } from '../store/authStore'

/** Restaure la session JWT (cookie) au chargement */
export function AuthBootstrap() {
  const bootstrap = useAuthStore((s) => s.bootstrap)

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  return null
}
