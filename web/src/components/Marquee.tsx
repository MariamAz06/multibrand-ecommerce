import { useTranslation } from 'react-i18next'

export function Marquee() {
  const { t } = useTranslation()
  const text = t('marquee.text')
  const loop = Array.from({ length: 8 }, (_, index) => index)

  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {loop.map((index) => (
          <span key={index} className="marquee-item">
            {text}
            <span className="marquee-dot" />
          </span>
        ))}
      </div>
    </div>
  )
}
