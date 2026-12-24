import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { OrderTracking } from '../components/OrderTracking'
import { PageLoader } from '../components/PageLoader'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { useLocalePath } from '../hooks/useLocalePath'
import { fetchMyOrder, fetchOrder, simulatePayment } from '../lib/api'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatPrice } from '../lib/format'
import { useAuthStore } from '../store/authStore'

/** Le paiement en ligne est simulé : le bouton n'existe qu'en dev ou si la démo l'autorise. */
const PAYMENT_STUB_ENABLED =
  !import.meta.env.PROD ||
  (import.meta.env.VITE_ENABLE_PAYMENT_STUB as string | undefined) === 'true'

export default function OrderConfirmationPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const qc = useQueryClient()
  const { numero } = useParams<{ numero: string }>()
  const [params] = useSearchParams()
  const telephone = params.get('tel') ?? ''
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)
  // Un client connecté retrouve sa commande sans téléphone dans l'URL
  const canLoad = Boolean(numero && (telephone || user))
  const waitingForSession = Boolean(numero && !telephone && !hydrated)

  const { data: order, isPending, isError, error } = useQuery({
    queryKey: ['order', numero, telephone || (user ? 'mine' : '')],
    queryFn: () =>
      telephone ? fetchOrder(numero!, telephone) : fetchMyOrder(numero!),
    enabled: canLoad,
  })

  const payMut = useMutation({
    mutationFn: () => simulatePayment(numero!, telephone || undefined),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['order', numero] }),
  })

  if (waitingForSession) {
    return <PageLoader />
  }

  if (!canLoad) {
    return (
      <section className="page-shell animate-fade">
        <PageMasthead title={t('order.title')} />
        <p className="error-state">{t('order.missingParams')}</p>
        <Link to={lp('/')} className="btn-primary mt-6 inline-flex btn-icon btn-liquid">
          <Icon name="arrowLeft" size={16} />
          {t('notFound.cta')}
        </Link>
      </section>
    )
  }

  if (isPending) {
    return <PageLoader />
  }

  if (isError || !order) {
    return (
      <section className="page-shell animate-fade">
        <PageMasthead title={t('order.title')} />
        <p className="error-state">{apiErrorMessage(error, t, 'order.error')}</p>
        <Link to={lp('/')} className="btn-primary mt-6 inline-flex btn-icon btn-liquid">
          <Icon name="arrowLeft" size={16} />
          {t('notFound.cta')}
        </Link>
      </section>
    )
  }

  return (
    <section className="page-shell order-confirm">
      <Reveal className="order-confirm-hero surface-ink" variant="scale">
        <span className="order-confirm-mark" aria-hidden="true">
          <Icon name="check" size={28} />
        </span>
        <PageMasthead
          dark
          eyebrow={t('order.confirmed')}
          title={t('order.title')}
          lead={t('order.thanks', { numero: order.numero })}
          meta={
            <span className="pill pill-signal">
              {t(`order.status_${order.statut}`, { defaultValue: order.statut })}
            </span>
          }
        />
      </Reveal>

      <div className="order-confirm-grid">
        <Reveal className="order-confirm-items surface" variant="fade" delay={0.08}>
          <h2 className="eyebrow !text-[var(--color-ink)]">{t('order.items')}</h2>
          <ul className="mt-4 divide-y divide-[var(--color-line)]">
            {order.items.map((item, idx) => (
              <li
                key={`${item.variantSku}-${idx}`}
                className="flex justify-between gap-4 py-3 text-sm"
              >
                <span>
                  {item.titre}
                  <span className="block text-soft">
                    {item.taille} · {colorLabel(t, item.couleur)} ×{item.quantite}
                  </span>
                </span>
                <span className="font-semibold">
                  {formatPrice(item.prix * item.quantite)}
                </span>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal as="aside" className="cart-summary" variant="fade" delay={0.14}>
          <h2 className="eyebrow !text-[var(--color-ink)]">{t('order.details')}</h2>
          <dl className="checkout-review mt-4 !border-0 !bg-transparent !p-0">
            <div>
              <dt>{t('order.number')}</dt>
              <dd className="font-display font-bold">{order.numero}</dd>
            </div>
            <div>
              <dt>{t('checkout.name')}</dt>
              <dd>{order.invite.nom}</dd>
            </div>
            <div>
              <dt>{t('checkout.phone')}</dt>
              <dd>{order.invite.telephone}</dd>
            </div>
            <div>
              <dt>{t('checkout.address')}</dt>
              <dd>
                {order.invite.adresse}
                <br />
                {order.invite.gouvernorat}
              </dd>
            </div>
            <div>
              <dt>{t('checkout.payment')}</dt>
              <dd>
                {order.paiement === 'online'
                  ? t('checkout.online')
                  : t('checkout.cod')}
                {order.paiementStatut ? ` · ${order.paiementStatut}` : ''}
              </dd>
            </div>
          </dl>
          {PAYMENT_STUB_ENABLED &&
            order.paiement === 'online' &&
            order.paiementStatut === 'pending' && (
              <>
                <button
                  type="button"
                  className="btn-primary mt-4 w-full btn-icon btn-liquid"
                  disabled={payMut.isPending}
                  onClick={() => payMut.mutate()}
                >
                  <Icon name="shield" size={16} />
                  {payMut.isPending
                    ? t('checkout.placing')
                    : t('checkout.simulatePay')}
                </button>
                {payMut.isError && (
                  <p className="field-error mt-2" role="alert">
                    {apiErrorMessage(payMut.error, t, 'order.error')}
                  </p>
                )}
              </>
            )}
          <div className="mt-4 space-y-2 border-t border-[var(--color-line)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-soft">{t('cart.subtotal')}</span>
              <span className="font-semibold">{formatPrice(order.sousTotal)}</span>
            </div>
            {(order.remise ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-soft">{t('checkout.discount')}</span>
                <span className="font-semibold">
                  −{formatPrice(order.remise ?? 0)}
                </span>
              </div>
            )}
            {(order.remiseFidelite ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-soft">{t('quote.loyaltyDiscount')}</span>
                <span className="font-semibold">
                  −{formatPrice(order.remiseFidelite ?? 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-soft">{t('cart.shipping')}</span>
              <span className="font-semibold">
                {order.fraisLivraison === 0
                  ? t('cart.shippingFree')
                  : formatPrice(order.fraisLivraison)}
              </span>
            </div>
            <div className="cart-summary-total">
              <span>{t('cart.total')}</span>
              <span>{formatPrice(order.total)}</span>
            </div>
          </div>
        </Reveal>
      </div>

      <Reveal className="surface mt-8 p-4 sm:p-5" variant="fade" delay={0.18}>
        <OrderTracking
          order={order}
          guestPhone={telephone}
          onChanged={() => {
            void qc.invalidateQueries({ queryKey: ['order', numero] })
            void qc.invalidateQueries({ queryKey: ['my-orders'] })
          }}
        />
      </Reveal>

      <Reveal className="mt-10 flex flex-wrap gap-3" variant="fade" delay={0.2}>
        <Link to={lp('/')} className="btn-primary inline-flex btn-icon btn-liquid">
          {t('order.continue')}
          <Icon name="arrowRight" size={16} className="btn-arrow" />
        </Link>
        <Link
          to={lp('/compte?tab=commandes')}
          className="btn-outline inline-flex btn-icon"
        >
          <Icon name="truck" size={14} />
          {t('account.orders')}
        </Link>
      </Reveal>
    </section>
  )
}
