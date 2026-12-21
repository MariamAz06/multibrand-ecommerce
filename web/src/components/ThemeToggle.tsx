import { useEffect, useState } from 'react'
import {
  applyTheme,
  cycleTheme,
  getStoredTheme,
  type ThemeMode,
} from '../lib/theme'

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(getStoredTheme)

  useEffect(() => {
    applyTheme(getStoredTheme())
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (getStoredTheme() === 'system') applyTheme('system')
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Thème: ${mode}`}
      title={`Thème: ${mode}`}
      onClick={() => {
        const next = cycleTheme(mode)
        setMode(next)
        applyTheme(next)
      }}
    >
      {mode === 'dark' ? '☾' : mode === 'light' ? '☀' : '◐'}
    </button>
  )
}
