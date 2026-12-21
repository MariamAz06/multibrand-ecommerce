import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cancelGuestOrder, cancelMyOrder } from '../lib/api'
import { resolveLocale } from '../lib/format'
import type { Order } from '../types'
import { Icon } from './Icon'

const FLOW = ['en_attente', 'confirmee', 'expediee', 'livree'] as const

/**
 * Suivi de commande : progression, transporteur / n° de suivi, historique,
 * points de fidélité et annulation (client connecté ou invité via téléphone).
 */
export function OrderTracking({
  order,
  guestPhone,
  onChanged,
}: {
  order: Order
  /** Renseigné pour un invité : l'annulation passe par numéro + téléphone. */
  guestPhone?: string
  onChanged?: () => void
}) {
  const { t, i18n } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  const [motif, setMotif] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)

  const cancelMut = useMutation({
    mutationFn: () =>
      guestPhone
        ? cancelGuestOrder(order.numero, guestPhone, motif.trim() || undefined)
        : cancelMyOrder(order.numero, motif.trim() || undefined),
    onSuccess: () => {
      setConfirming(false)
      setMsg({ text: t('tracking.cancelled'), ok: true })
      onChanged?.()
    },
    onError: (err: Error) => setMsg({ text: err.message, ok: false }),
  })

  const cancelled = order.statut === 'annulee'
  const currentIdx = FLOW.indexOf(order.statut as (typeof FLOW)[number])
  const locale = resolveLocale(i18n.language)

  return (
    <div className="order-tracking">
      <h3 className="eyebrow !text-[var(--color-ink)]">{t('tracking.title')}</h3>

      {cancelled ? (
        <p className="order-tracking-cancelled">
          <Icon name="close" size={14} />
          {t('order.status_annulee')}
        </p>
      ) : (
        <ol className="order-stepper" aria-label={t('tracking.title')}>
          {FLOW.map((s, i) => (
            <li
              key={s}
              className={`order-stepper-step${i < currentIdx ? ' is-done' : ''}${i === currentIdx ? ' is-current' : ''}`}
              aria-current={i === currentIdx ? 'step' : undefined}
            >
              <span className="order-stepper-dot">
                {i < currentIdx ? <Icon name="check" size={11} /> : i + 1}
              </span>
              <span className="order-stepper-label">{t(`order.status_${s}`)}</span>
            </li>
          ))}
        </ol>
      )}

      {order.suiviNumero ? (
        <dl className="order-tracking-carrier">
          <div>
            <dt>{t('tracking.carrier')}</dt>
            <dd>{order.transporteur || '—'}</dd>
          </div>
          <div>
            <dt>{t('tracking.trackingNo')}</dt>
            <dd className="font-display font-bold">{order.suiviNumero}</dd>
          </div>
        </dl>
      ) : null}

      {order.userId && (order.pointsGagnes ?? 0) > 0 && !cancelled && order.statut !== 'livree' ? (
        <p className="text-sm text-soft">
          {t('tracking.pointsPending', { points: order.pointsGagnes })}
        </p>
      ) : null}
      {(order.pointsUtilises ?? 0) > 0 ? (
        <p className="text-sm text-soft">
          {t('tracking.pointsUsed', { points: order.pointsUtilises })}
        </p>
      ) : null}

      <ol className="order-timeline mt-4">
        {(order.historiqueStatuts ?? []).map((ev, i) => (
          <li key={`${ev.statut}-${i}`}>
            <span className="order-timeline-dot" />
            <div>
              <p className="font-semibold">
                {t(`order.status_${ev.statut}`, { defaultValue: ev.statut })}
              </p>
              <p className="text-xs text-soft">
                {ev.at ? new Date(ev.at).toLocaleString(locale) : ''}
                {ev.note ? ` — ${ev.note}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {order.annulable ? (
        confirming ? (
          <div className="order-cancel-panel" role="alertdialog" aria-live="polite">
            <p className="text-sm">{t('tracking.cancelConfirm')}</p>
            <label className="field mt-2">
              <span>{t('tracking.cancelReason')}</span>
              <input
                value={motif}
                maxLength={200}
                onChange={(e) => setMotif(e.target.value)}
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary"
                disabled={cancelMut.isPending}
                onClick={() => cancelMut.mutate()}
              >
                {t('tracking.confirmCancel')}
              </button>
              <button
                type="button"
                className="btn-outline"
                disabled={cancelMut.isPending}
                onClick={() => setConfirming(false)}
              >
                {t('tracking.keepOrder')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn-outline btn-icon mt-4"
            onClick={() => {
              setMsg(null)
              setConfirming(true)
            }}
          >
            <Icon name="close" size={14} />
            {t('tracking.cancel')}
          </button>
        )
      ) : !cancelled && order.statut !== 'livree' ? (
        <p className="text-xs text-soft mt-4">{t('tracking.cancelUnavailable')}</p>
      ) : null}

      {msg ? (
        <p className={`product-feedback${msg.ok ? ' is-ok' : ''}`} role="status">
          {msg.text}
        </p>
      ) : null}
    </div>
  )
}
