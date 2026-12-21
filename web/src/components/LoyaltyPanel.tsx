import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchLoyalty } from '../lib/api'
import { formatPrice, resolveLocale } from '../lib/format'

export function LoyaltyPanel() {
  const { t, i18n } = useTranslation()
  const { data, isPending, isError } = useQuery({
    queryKey: ['loyalty'],
    queryFn: fetchLoyalty,
  })
  const locale = resolveLocale(i18n.language)

  if (isPending) return <p className="text-soft">{t('order.loading')}</p>
  if (isError || !data) return <p className="error-state">{t('order.error')}</p>

  return (
    <div className="loyalty-panel">
      <div className="surface loyalty-card">
        <p className="eyebrow">{t('loyalty.balance')}</p>
        <p className="loyalty-points font-display">{data.points}</p>
        <p className="text-soft text-sm">
          {t('loyalty.worth', { value: formatPrice(data.valeurMillimes) })}
        </p>
        <ul className="loyalty-rules text-sm">
          <li>{t('loyalty.howEarn')}</li>
          <li>{t('loyalty.howUse')}</li>
        </ul>
      </div>

      <div className="surface p-4 sm:p-5">
        <h2 className="eyebrow !text-[var(--color-ink)]">{t('loyalty.history')}</h2>
        {data.historique.length === 0 ? (
          <p className="text-soft mt-3">{t('loyalty.empty')}</p>
        ) : (
          <ul className="loyalty-history">
            {data.historique.map((h, i) => (
              <li key={`${h.at}-${i}`}>
                <div>
                  <p className="font-semibold">{t(`loyalty.${h.type}`)}</p>
                  <p className="text-xs text-soft">
                    {new Date(h.at).toLocaleDateString(locale)}
                    {h.numero ? ` · ${t('loyalty.order', { numero: h.numero })}` : ''}
                  </p>
                </div>
                <span className={`loyalty-delta${h.delta < 0 ? ' is-neg' : ''}`}>
                  {h.delta > 0 ? '+' : ''}
                  {h.delta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
