import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { GENRES, PRODUCT_TYPES, type Genre } from '../types'

type Props = {
  open: boolean
  onClose: () => void
}

export function MegaMenu({ open, onClose }: Props) {
  const { t } = useTranslation()
  const lp = useLocalePath()

  if (!open) return null

  return (
    <div className="mega-menu" role="navigation" aria-label={t('home.univers')}>
      {GENRES.map((genre: Genre) => (
        <div key={genre} className={`mega-menu-col is-${genre}`}>
          <h3>{t(`genres.${genre}`)}</h3>
          {PRODUCT_TYPES.map((type) => (
            <Link
              key={type}
              to={lp(`/${genre}/${type}`)}
              onClick={onClose}
            >
              {t(`types.${type}`)}
            </Link>
          ))}
        </div>
      ))}
    </div>
  )
}
