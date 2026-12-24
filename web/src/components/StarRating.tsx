import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { formatRating } from '../lib/format'

/** Affichage en lecture seule (note moyenne, y compris décimale). */
export function Stars({
  value,
  size = 16,
  className = '',
}: {
  value: number
  size?: number
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const pct = Math.max(0, Math.min(5, value)) * 20
  return (
    <span
      className={`stars ${className}`.trim()}
      style={{ fontSize: size }}
      role="img"
      aria-label={t('reviews.ratingOf', { n: formatRating(value, i18n.language) })}
    >
      <span className="stars-base" aria-hidden="true">
        ★★★★★
      </span>
      <span className="stars-fill" style={{ width: `${pct}%` }} aria-hidden="true">
        ★★★★★
      </span>
    </span>
  )
}

/** Saisie accessible d'une note de 1 à 5 (boutons radio). */
export function StarInput({
  value,
  onChange,
  label,
}: {
  value: number
  onChange: (n: number) => void
  label: string
}) {
  const { t } = useTranslation()
  const name = useId()
  return (
    <fieldset className="star-input">
      <legend className="eyebrow !text-[var(--color-ink)]">{label}</legend>
      <div className="star-input-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`star-input-star${value >= n ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="sr-only"
            />
            <span aria-hidden="true">★</span>
            <span className="sr-only">{t('reviews.ratingOf', { n })}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
