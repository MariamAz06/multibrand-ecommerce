import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { isAppLang } from '../i18n'
import { parseLocalePath } from '../i18n/routing'

/** Aligne i18n ↔ préfixe URL `/:lang` et rend les pages enfants */
export function LocaleSync() {
  const { lang } = useParams()
  const { i18n } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (lang && isAppLang(lang)) {
      if (i18n.language !== lang) void i18n.changeLanguage(lang)
      return
    }

    const { rest } = parseLocalePath(location.pathname)
    const preferred = isAppLang(i18n.language) ? i18n.language : 'fr'
    const target = rest === '/' ? `/${preferred}` : `/${preferred}${rest}`
    navigate(target + location.search, { replace: true })
  }, [lang, i18n, location.pathname, location.search, navigate])

  if (!lang || !isAppLang(lang)) return null

  return <Outlet />
}
