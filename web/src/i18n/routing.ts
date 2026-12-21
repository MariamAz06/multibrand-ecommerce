import { isAppLang, type AppLang } from './index'

/** Préfixe une route interne avec la locale active */
export function localePath(lang: string, path = '/'): string {
  const locale: AppLang = isAppLang(lang) ? lang : 'fr'
  const clean = path.startsWith('/') ? path : `/${path}`
  if (clean === '/') return `/${locale}`
  return `/${locale}${clean}`
}

/** Extrait lang + reste du pathname `/fr/femme/vetements` */
export function parseLocalePath(pathname: string): {
  lang: AppLang
  rest: string
} {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length > 0 && isAppLang(parts[0])) {
    const rest = '/' + parts.slice(1).join('/')
    return { lang: parts[0], rest: rest === '/' ? '/' : rest }
  }
  return { lang: 'fr', rest: pathname || '/' }
}
