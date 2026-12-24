import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { colorToSwatch } from '../lib/colorSwatch'
import {
  LOW_STOCK_THRESHOLD,
  ONE_SIZE,
  colorSoldOut,
  findVariant,
  variantColors,
  variantSizes,
  variantState,
} from '../lib/variants'
import type { ProductVariant } from '../types'

export function VariantPicker({
  variants,
  color,
  size,
  onColorChange,
  onSizeChange,
  onOpenSizeGuide,
}: {
  variants: ProductVariant[]
  color: string
  size: string
  onColorChange: (couleur: string) => void
  onSizeChange: (taille: string) => void
  onOpenSizeGuide?: () => void
}) {
  const { t } = useTranslation()
  const uid = useId()
  const colors = variantColors(variants)
  const sizes = variantSizes(variants)
  const selected = findVariant(variants, color, size)
  const oneSize = sizes.length === 1 && sizes[0] === ONE_SIZE
  const sizeLabel = (taille: string) =>
    taille === ONE_SIZE ? t('product.oneSize') : taille

  let status: { text: string; tone: 'low' | 'out' } | null = null
  if (selected && selected.stock < 1) {
    status = { text: t('product.variantSoldOut'), tone: 'out' }
  } else if (selected && selected.stock <= LOW_STOCK_THRESHOLD) {
    status = { text: t('product.lowStock', { count: selected.stock }), tone: 'low' }
  }

  return (
    <div className="variant-picker">
      <fieldset className="product-option-block variant-group">
        <legend className="variant-legend">
          <span className="eyebrow !text-[var(--color-ink)]">{t('product.colors')}</span>
          <span className="variant-legend__value">{colorLabel(t, color)}</span>
        </legend>
        <div className="product-color-swatches">
          {colors.map((c) => {
            const soldOut = colorSoldOut(variants, c)
            return (
              <label
                key={c}
                className={`product-color-swatch${color === c ? ' is-active' : ''}${soldOut ? ' is-soldout' : ''}`}
                style={{ background: colorToSwatch(c) }}
                title={colorLabel(t, c)}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`${uid}-color`}
                  value={c}
                  checked={color === c}
                  onChange={() => onColorChange(c)}
                />
                <span className="sr-only">
                  {soldOut ? `${colorLabel(t, c)} (${t('product.soldOutShort')})` : colorLabel(t, c)}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="product-option-block variant-group">
        <legend className="variant-legend">
          <span className="eyebrow !text-[var(--color-ink)]">{t('admin.size')}</span>
          <span className="variant-legend__value">{sizeLabel(size)}</span>
        </legend>
        {onOpenSizeGuide ? (
          <button
            type="button"
            className="product-size-guide-link"
            onClick={onOpenSizeGuide}
            aria-haspopup="dialog"
          >
            {t('sizeGuide.open')}
          </button>
        ) : null}
        {oneSize ? null : (
          <div className="product-size-row">
            {sizes.map((s) => {
              const state = variantState(variants, color, s)
              return (
                <label
                  key={s}
                  className={`product-size-btn${size === s ? ' is-active' : ''}${state === 'soldOut' ? ' is-soldout' : ''}${state === 'missing' ? ' is-missing' : ''}`}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`${uid}-size`}
                    value={s}
                    checked={size === s}
                    disabled={state === 'missing'}
                    onChange={() => onSizeChange(s)}
                  />
                  <span aria-hidden="true">{sizeLabel(s)}</span>
                  <span className="sr-only">
                    {state === 'available'
                      ? sizeLabel(s)
                      : `${sizeLabel(s)} (${t(state === 'soldOut' ? 'product.soldOutShort' : 'product.unavailableInColor')})`}
                  </span>
                </label>
              )
            })}
          </div>
        )}
        <p
          className={`variant-status${status ? ` is-${status.tone}` : ''}`}
          aria-live="polite"
        >
          {status?.text}
        </p>
      </fieldset>
    </div>
  )
}
