import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Magnetic } from '../components/Magnetic'
import { Reveal } from '../components/Reveal'
import { useLocalePath } from '../hooks/useLocalePath'

export default function NotFoundPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()

  return (
    <section className="page-shell notfound-page">
      <Reveal variant="scale">
        <p className="notfound-code" aria-hidden="true">
          {t('notFound.code')}
        </p>
        <span className="page-stamp notfound-stamp" aria-hidden="true">
          {t('notFound.stamp')}
        </span>
        <p className="eyebrow">{t('notFound.code')}</p>
        <div className="page-masthead-title-wrap mt-3">
          <span className="page-masthead-ghost" aria-hidden="true">
            {t('notFound.title')}
          </span>
          <h1 className="type-display page-masthead-title">{t('notFound.title')}</h1>
        </div>
        <p className="mt-4 max-w-md text-soft">{t('notFound.body')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Magnetic>
            <Link to={lp('/')} className="btn-primary btn-icon btn-liquid">
              <Icon name="arrowLeft" size={16} />
              {t('notFound.cta')}
            </Link>
          </Magnetic>
          <Link to={lp('/femme/vetements')} className="btn-outline btn-icon">
            {t('cart.continueShopping')}
            <Icon name="arrowRight" size={14} className="btn-arrow" />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}
