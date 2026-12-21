import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { BRAND } from '../lib/brand'

const images = {
  femme:
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=70',
  homme:
    'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=800&q=70',
  enfant:
    'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=70',
}

export function BentoGrid() {
  const { t } = useTranslation()
  const lp = useLocalePath()

  return (
    <section className="bento-grid" aria-labelledby="bento-heading">
      <h2 id="bento-heading" className="sr-only">
        {t('home.univers')}
      </h2>
      <Link to={lp('/femme/vetements')} className="bento-cell bento-femme">
        <img src={images.femme} alt="" loading="lazy" width={800} height={1000} />
        <p className="eyebrow !text-[#111]">01</p>
        <p className="bento-title">{t('genres.femme')}</p>
        <p className="mt-2 max-w-xs text-sm !text-[#111]">
          {t('home.genreCopy.femme')}
        </p>
      </Link>

      <Link to={lp('/homme/vetements')} className="bento-cell bento-homme">
        <img src={images.homme} alt="" loading="lazy" width={800} height={600} />
        <p className="eyebrow !text-white">02</p>
        <p className="bento-title">{t('genres.homme')}</p>
        <p className="mt-2 max-w-xs text-sm !text-white">
          {t('home.genreCopy.homme')}
        </p>
      </Link>

      <Link to={lp('/enfant/vetements')} className="bento-cell bento-enfant">
        <img src={images.enfant} alt="" loading="lazy" width={800} height={600} />
        <p className="eyebrow !text-[#111]">03</p>
        <p className="bento-title">{t('genres.enfant')}</p>
        <p className="mt-2 max-w-xs text-sm !text-[#111]">
          {t('home.genreCopy.enfant')}
        </p>
      </Link>

      <div className="bento-cell bento-sage bento-look">
        <p className="eyebrow !text-[#111]">{t('home.lookEyebrow')}</p>
        <p className="bento-title">
          {t('home.lookTitle')}{' '}
          <span className="kinetic-accent">{BRAND.season}</span>
        </p>
        <p className="mt-3 max-w-sm text-sm !text-[#111]">{t('home.lookBody')}</p>
      </div>

      <Link to={lp('/marques')} className="bento-cell sticker-blue bento-brands">
        <p className="eyebrow !text-white">{t('nav.brands')}</p>
        <p className="bento-title">{t('home.ctaBrands')}</p>
      </Link>
    </section>
  )
}
