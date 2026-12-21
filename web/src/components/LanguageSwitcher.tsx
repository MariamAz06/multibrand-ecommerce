import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { isAppLang, type AppLang } from '../i18n'
import { parseLocalePath } from '../i18n/routing'

const OPTIONS: { code: AppLang; label: string }[] = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'ar', label: 'عربي' },
]

export function LanguageSwitcher({
  className = '',
}: {
  className?: string
}) {
  const { i18n, t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const current = isAppLang(i18n.language) ? i18n.language : 'fr'

  const switchTo = async (lang: AppLang) => {
    await i18n.changeLanguage(lang)
    const { rest } = parseLocalePath(location.pathname)
    const next =
      rest === '/' ? `/${lang}` : `/${lang}${rest === '/' ? '' : rest}`
    navigate(next + location.search, { replace: true })
  }

  return (
    <div
      className={`lang-switch ${className}`.trim()}
      role="group"
      aria-label={t('nav.language')}
    >
      {OPTIONS.map(({ code, label }, i) => (
        <span key={code} className="lang-switch-item">
          {i > 0 ? <span className="lang-switch-sep" aria-hidden="true">|</span> : null}
          <button
            type="button"
            onClick={() => void switchTo(code)}
            className={`lang-switch-btn${current === code ? ' is-active' : ''}`}
            aria-pressed={current === code}
            lang={code}
          >
            {label}
          </button>
        </span>
      ))}
    </div>
  )
}
