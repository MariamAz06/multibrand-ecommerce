import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  applyTheme,
  cycleTheme,
  getStoredTheme,
  type ThemeMode,
} from '../lib/theme'

export function ThemeToggle() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<ThemeMode>(getStoredTheme)
  const label = t('theme.label', { mode: t(`theme.${mode}`) })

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
      aria-label={label}
      title={label}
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
