import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router-dom'
import { useCartCount } from '../hooks/useCartCount'
import { useLocalePath } from '../hooks/useLocalePath'
import { openSearchPalette } from '../lib/cartEvents'
import { useCartStore } from '../store/cartStore'
import { Icon } from './Icon'

export function BottomNav() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const location = useLocation()
  const count = useCartCount()
  const openDrawer = useCartStore((s) => s.openDrawer)

  const parts = location.pathname.split('/').filter(Boolean)
  const pathAfterLang = parts.slice(1).join('/')
  const isHome = parts.length <= 1
  const isCategories =
    parts[2] === 'femme' ||
    parts[2] === 'homme' ||
    parts[2] === 'enfant' ||
    pathAfterLang.startsWith('marques')
  const isFav = pathAfterLang === 'favoris'

  return (
    <nav className="bottom-nav" aria-label={t('nav.mobile', { defaultValue: 'Navigation' })}>
      <Link
        to={lp('/')}
        className={`bottom-nav__item${isHome ? ' is-active' : ''}`}
      >
        <Icon name="spark" size={20} />
        <span>{t('nav.home', { defaultValue: 'Accueil' })}</span>
      </Link>
      <Link
        to={lp('/femme/vetements')}
        className={`bottom-nav__item${isCategories ? ' is-active' : ''}`}
      >
        <Icon name="filter" size={20} />
        <span>{t('nav.categories', { defaultValue: 'Catégories' })}</span>
      </Link>
      <button
        type="button"
        className="bottom-nav__item"
        onClick={openSearchPalette}
      >
        <Icon name="search" size={20} />
        <span>{t('nav.search', { defaultValue: 'Recherche' })}</span>
      </button>
      <Link
        to={lp('/favoris')}
        className={`bottom-nav__item${isFav ? ' is-active' : ''}`}
      >
        <Icon name="heart" size={20} />
        <span>{t('account.favorites')}</span>
      </Link>
      <button
        type="button"
        className="bottom-nav__item"
        onClick={openDrawer}
        aria-label={t('nav.bag')}
      >
        <span className="bottom-nav__wrap">
          <Icon name="bag" size={20} />
          {count > 0 ? (
            <span className="bottom-nav__badge" aria-hidden>
              {count > 9 ? '9+' : count}
            </span>
          ) : null}
        </span>
        <span>{t('nav.bag')}</span>
      </button>
    </nav>
  )
}