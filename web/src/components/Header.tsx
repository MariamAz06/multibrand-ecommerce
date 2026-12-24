import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useCartCount } from '../hooks/useCartCount'
import { useLocalePath } from '../hooks/useLocalePath'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'
import { Icon } from './Icon'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Magnetic } from './Magnetic'
import { Picture } from './Picture'
import { ThemeToggle } from './ThemeToggle'

const LOGO_WIDTHS = [140, 280] as const

export function Header() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const location = useLocation()
  const cartCount = useCartCount()
  const openDrawer = useCartStore((s) => s.openDrawer)
  const user = useAuthStore((s) => s.user)
  const [scrolled, setScrolled] = useState(false)

  const pathParts = location.pathname.split('/').filter(Boolean)
  const isHome = pathParts.length <= 1

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const genres = [
    { label: t('nav.femme'), path: lp('/femme/vetements') },
    { label: t('nav.homme'), path: lp('/homme/vetements') },
    { label: t('nav.enfant'), path: lp('/enfant/vetements') },
  ] as const

  const accountPath = !user
    ? lp('/connexion')
    : user.role === 'admin'
      ? lp('/admin')
      : lp('/compte')

  const headerClass = [
    'site-header',
    isHome ? 'site-header--home' : '',
    scrolled || !isHome ? 'is-solid' : 'is-transparent',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <header className={headerClass}>
      <div className="site-header-bar">
        <div className="site-header-inner">
          <Link to={lp('/')} className="site-logo" aria-label={t('brand')}>
            <Picture
              className="site-logo-img site-logo-img--ink"
              src="/brand/logo-nav.png"
              widths={LOGO_WIDTHS}
              sizes="68px"
              alt=""
              width={575}
              height={393}
              priority
            />
            <Picture
              className="site-logo-img site-logo-img--light"
              src="/brand/logo-nav-light.png"
              widths={LOGO_WIDTHS}
              sizes="68px"
              alt=""
              width={575}
              height={393}
              priority
            />
          </Link>

          <nav className="site-nav-desktop" aria-label={t('nav.main')}>
            {genres.map(({ label, path }) => (
              <NavLink key={path} to={path} className="nav-link" viewTransition>
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="site-header-actions">
            <ThemeToggle />
            <button
              type="button"
              className="bag-link"
              aria-label={t('nav.search')}
              onClick={() =>
                window.dispatchEvent(new CustomEvent('pourl:open-search'))
              }
            >
              <Icon name="search" size={18} className="ui-icon--draw" />
            </button>
            <LanguageSwitcher />
            <Magnetic strength={0.22}>
              <Link
                to={accountPath}
                className="bag-link"
                aria-label={user ? t('nav.account') : t('nav.login')}
                viewTransition
              >
                <Icon name="user" size={18} className="ui-icon--draw" />
                <span className="hidden sm:inline" aria-hidden="true">
                  {user ? t('nav.account') : t('nav.login')}
                </span>
              </Link>
            </Magnetic>
            <Magnetic strength={0.22}>
              <button
                type="button"
                className="bag-link"
                aria-label={`${t('nav.bag')}, ${cartCount}`}
                onClick={openDrawer}
              >
                <Icon name="bag" size={18} className="ui-icon--draw" />
                <span className="hidden sm:inline">{t('nav.bag')}</span>
                <span key={cartCount} className="bag-count bag-count-pulse">
                  {cartCount}
                </span>
              </button>
            </Magnetic>
          </div>
        </div>

        <nav className="site-nav-mobile" aria-label={t('nav.departments')}>
          {genres.map(({ label, path }) => (
            <NavLink key={path} to={path} className="nav-link">
              {label}
            </NavLink>
          ))}
          <NavLink to={accountPath} className="nav-link">
            {user ? t('nav.account') : t('nav.login')}
          </NavLink>
        </nav>
      </div>
    </header>
  )
}
