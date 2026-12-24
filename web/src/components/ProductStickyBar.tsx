import { useTranslation } from 'react-i18next'
import { formatPrice } from '../lib/format'
import { Icon } from './Icon'
import { SmartImage } from './SmartImage'
import { Button } from './ui'

/** Barre d'achat fixe en bas d'écran (mobile), quand le bouton principal n'est plus visible */
export function ProductStickyBar({
  visible,
  title,
  image,
  price,
  variantLabel,
  soldOut,
  adding,
  onAdd,
  onNotify,
  onChangeVariant,
}: {
  visible: boolean
  title: string
  image?: string
  price: number
  variantLabel: string
  soldOut: boolean
  adding: boolean
  onAdd: () => void
  onNotify: () => void
  onChangeVariant: () => void
}) {
  const { t } = useTranslation()

  return (
    <div
      className={`pdp-sticky-cta${visible ? ' is-visible' : ''}`}
      role="region"
      aria-label={t('product.stickyLabel')}
      aria-hidden={!visible}
      inert={!visible}
    >
      {image ? (
        <SmartImage
          src={image}
          alt=""
          aspectRatio="3 / 4"
          maxWidth={120}
          sizes="40px"
          className="pdp-sticky-cta__thumb"
        />
      ) : null}
      <div className="pdp-sticky-cta__info">
        <p className="pdp-sticky-cta__title">{title}</p>
        <p className="pdp-sticky-cta__meta">
          <span className="pdp-sticky-cta__price">{formatPrice(price)}</span>
          <button
            type="button"
            className="pdp-sticky-cta__variant"
            onClick={onChangeVariant}
            aria-label={t('product.changeVariant', { variant: variantLabel })}
          >
            {variantLabel}
          </button>
        </p>
      </div>
      {soldOut ? (
        <Button variant="outline" icon={<Icon name="mail" size={15} />} onClick={onNotify}>
          {t('product.notifyMe')}
        </Button>
      ) : (
        <Button loading={adding} icon={<Icon name="bag" size={15} />} onClick={onAdd}>
          {adding ? t('product.adding') : t('product.addShort')}
        </Button>
      )}
    </div>
  )
}
