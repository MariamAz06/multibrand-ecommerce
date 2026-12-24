import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { PRODUCT_TYPES, type Genre, type ProductType } from '../types'

interface Props {
  genre: Genre
}

export function TypeNav({ genre }: Props) {
  const { t } = useTranslation()
  const lp = useLocalePath()

  return (
    <nav className="type-nav" aria-label={t('nav.types')}>
      {PRODUCT_TYPES.map((type: ProductType) => (
        <NavLink
          key={type}
          to={lp(`/${genre}/${type}`)}
          className={({ isActive }) =>
            `type-nav-link${isActive ? ' is-active' : ''}`
          }
        >
          {t(`types.${type}`)}
        </NavLink>
      ))}
    </nav>
  )
}
