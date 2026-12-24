import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchAdminAdvancedStats } from '../../lib/api'
import { formatPrice, resolveLocale } from '../../lib/format'

const PERIODS = [7, 30, 90] as const

function Delta({ value }: { value: number }) {
  const { t } = useTranslation()
  const tone = value > 0 ? 'is-up' : value < 0 ? 'is-down' : ''
  return (
    <span className={`admin-delta ${tone}`} title={t('adminPlus.vsPrevious')}>
      {value > 0 ? '▲' : value < 0 ? '▼' : '='} {Math.abs(value)}%
    </span>
  )
}

/** Tableau de bord avancé : CA, commandes, panier moyen, tops, répartitions. */
export function AdminAnalytics() {
  const { t, i18n } = useTranslation()
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30)
  const locale = resolveLocale(i18n.language)

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin-advanced', days],
    queryFn: () => fetchAdminAdvancedStats(days),
  })

  if (isPending) return <p className="text-soft">…</p>
  if (isError || !data) {
    return (
      <p className="error-state">
        {error instanceof Error ? error.message : t('order.error')}
      </p>
    )
  }

  const maxCa = Math.max(...data.serie.map((d) => d.ca), 1)
  const labelEvery = days <= 7 ? 1 : days <= 30 ? 5 : 15
  const maxTop = Math.max(...data.topProduits.map((p) => p.quantite), 1)
  const maxGov = Math.max(...data.gouvernorats.map((g) => g.commandes), 1)
  const totalPay = Object.values(data.paiements).reduce((a, b) => a + b, 0)
  const totalStatus = Object.values(data.statuts).reduce((a, b) => a + b, 0)

  return (
    <div className="admin-analytics">
      <div className="admin-analytics-head">
        <h2 className="eyebrow !text-[var(--color-ink)]">{t('adminPlus.period')}</h2>
        <div className="admin-period" role="group" aria-label={t('adminPlus.period')}>
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              className={`admin-period-btn${days === p ? ' is-active' : ''}`}
              aria-pressed={days === p}
              onClick={() => setDays(p)}
            >
              {t('adminPlus.days', { n: p })}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-stats">
        <div>
          <p className="eyebrow">{t('adminPlus.revenue')}</p>
          <p className="font-display mt-2 text-3xl font-bold">
            {formatPrice(data.periode.ca)}
          </p>
          <Delta value={data.evolution.ca} />
        </div>
        <div>
          <p className="eyebrow">{t('adminPlus.ordersCount')}</p>
          <p className="font-display mt-2 text-3xl font-bold">
            {data.periode.commandes}
          </p>
          <Delta value={data.evolution.commandes} />
        </div>
        <div>
          <p className="eyebrow">{t('adminPlus.avgBasket')}</p>
          <p className="font-display mt-2 text-3xl font-bold">
            {formatPrice(data.periode.panierMoyen)}
          </p>
          <Delta value={data.evolution.panierMoyen} />
        </div>
        <div>
          <p className="eyebrow">{t('adminPlus.newCustomers')}</p>
          <p className="font-display mt-2 text-3xl font-bold">
            {data.nouveauxClients}
          </p>
          <span className="admin-delta">
            {t('adminPlus.cancelledOrders')}: {data.annulees}
          </span>
        </div>
      </div>

      <div className="admin-sales-chart" aria-label={t('adminPlus.revenue')}>
        <p className="eyebrow">{t('adminPlus.revenue')}</p>
        <div className="admin-sales-chart-bars">
          {data.serie.map((d, i) => (
            <div key={d.date} className="admin-sales-chart-col">
              <div
                className="admin-sales-chart-bar"
                style={{ height: `${Math.max(3, (d.ca / maxCa) * 100)}%` }}
                title={`${new Date(d.date).toLocaleDateString(locale)} — ${formatPrice(d.ca)} (${d.commandes})`}
              />
              <span>
                {i % labelEvery === 0 || i === data.serie.length - 1
                  ? new Date(d.date).toLocaleDateString(locale, {
                      day: '2-digit',
                      month: '2-digit',
                    })
                  : ''}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-analytics-grid">
        <section className="admin-panel">
          <h3 className="eyebrow !text-[var(--color-ink)]">
            {t('adminPlus.topProducts')}
          </h3>
          {data.topProduits.length === 0 ? (
            <p className="text-soft mt-3">{t('adminPlus.noData')}</p>
          ) : (
            <ul className="admin-bars">
              {data.topProduits.map((p) => (
                <li key={p.slug}>
                  <div className="admin-bars-head">
                    <span className="truncate">{p.titre}</span>
                    <span className="text-soft text-xs">
                      {t('adminPlus.units', { n: p.quantite })} · {formatPrice(p.ca)}
                    </span>
                  </div>
                  <span className="admin-bars-track">
                    <span style={{ width: `${(p.quantite / maxTop) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <h3 className="eyebrow !text-[var(--color-ink)]">
            {t('adminPlus.byGovernorate')}
          </h3>
          {data.gouvernorats.length === 0 ? (
            <p className="text-soft mt-3">{t('adminPlus.noData')}</p>
          ) : (
            <ul className="admin-bars">
              {data.gouvernorats.map((g) => (
                <li key={g.gouvernorat}>
                  <div className="admin-bars-head">
                    <span>{g.gouvernorat}</span>
                    <span className="text-soft text-xs">
                      {g.commandes} · {formatPrice(g.ca)}
                    </span>
                  </div>
                  <span className="admin-bars-track">
                    <span style={{ width: `${(g.commandes / maxGov) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <h3 className="eyebrow !text-[var(--color-ink)]">
            {t('adminPlus.paymentSplit')}
          </h3>
          <ul className="admin-split">
            {Object.entries(data.paiements).map(([k, n]) => (
              <li key={k}>
                <span>{k === 'online' ? t('checkout.online') : t('checkout.cod')}</span>
                <strong>
                  {n}
                  <span className="text-soft text-xs">
                    {' '}
                    ({totalPay ? Math.round((n / totalPay) * 100) : 0}%)
                  </span>
                </strong>
              </li>
            ))}
            {totalPay === 0 ? (
              <li className="text-soft">{t('adminPlus.noData')}</li>
            ) : null}
          </ul>
          <h3 className="eyebrow !text-[var(--color-ink)] mt-5">
            {t('adminPlus.loyaltyUsed')}
          </h3>
          <p className="mt-2 text-sm">
            {t('adminPlus.userPoints', { n: data.fidelite.pointsUtilises })} · {formatPrice(data.fidelite.remiseTotale)}
          </p>
        </section>

        <section className="admin-panel">
          <h3 className="eyebrow !text-[var(--color-ink)]">
            {t('adminPlus.statusSplit')}
          </h3>
          <ul className="admin-split">
            {Object.entries(data.statuts).map(([k, n]) => (
              <li key={k}>
                <span className={`order-status-badge is-${k}`}>
                  {t(`order.status_${k}`, { defaultValue: k })}
                </span>
                <strong>
                  {n}
                  <span className="text-soft text-xs">
                    {' '}
                    ({totalStatus ? Math.round((n / totalStatus) * 100) : 0}%)
                  </span>
                </strong>
              </li>
            ))}
            {totalStatus === 0 ? (
              <li className="text-soft">{t('adminPlus.noData')}</li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  )
}
