import { zodResolver } from '@hookform/resolvers/zod'
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { Button, Input, Select } from '../components/ui'
import { useLocalePath } from '../hooks/useLocalePath'
import { createOrder, quoteOrder } from '../lib/api'
import { formatPrice } from '../lib/format'
import { GOVERNORATES } from '../lib/governorates'
import { checkoutSchema, type CheckoutValues } from '../lib/schemas'
import { calcShipping } from '../lib/shipping'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

type Step = 1 | 2 | 3

export default function CheckoutPage() {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const { items, sousTotal, clear } = useCartStore()
  const [step, setStep] = useState<Step>(1)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      nom: '',
      telephone: '',
      email: '',
      adresse: '',
      gouvernorat: '',
      notes: '',
      couponCode:
        typeof sessionStorage !== 'undefined'
          ? (sessionStorage.getItem('pourl_coupon') ?? '')
          : '',
      paiement: 'cod',
    },
    mode: 'onBlur',
  })

  useEffect(() => {
    if (!user) return
    setValue('nom', user.nom)
    setValue('telephone', user.telephone || '')
    setValue('email', user.email)
    const def = user.adresses?.find((a) => a.isDefault) ?? user.adresses?.[0]
    if (def) {
      setValue('adresse', def.adresse)
      setValue('gouvernorat', def.gouvernorat)
    }
  }, [user, setValue])

  const values = useWatch({ control })
  const sub = sousTotal()

  /* Aperçu serveur : coupon + points de fidélité + livraison */
  const [appliedCoupon, setAppliedCoupon] = useState(() =>
    typeof sessionStorage !== 'undefined'
      ? (sessionStorage.getItem('pourl_coupon') ?? '')
      : '',
  )
  const [pointsRequested, setPointsRequested] = useState(0)
  const [pointsDebounced, setPointsDebounced] = useState(0)
  useEffect(() => {
    const id = window.setTimeout(() => setPointsDebounced(pointsRequested), 350)
    return () => window.clearTimeout(id)
  }, [pointsRequested])

  const quoteItems = useMemo(
    () =>
      items.map((i) => ({
        productId: i.productId,
        variantSku: i.variantSku,
        quantite: i.quantite,
      })),
    [items],
  )
  const quoteQuery = useQuery({
    queryKey: [
      'quote',
      quoteItems,
      values.gouvernorat || '',
      appliedCoupon,
      user ? pointsDebounced : 0,
      user?._id ?? 'guest',
    ],
    queryFn: () =>
      quoteOrder({
        items: quoteItems,
        gouvernorat: values.gouvernorat || undefined,
        couponCode: appliedCoupon || undefined,
        pointsUtilises: user && pointsDebounced > 0 ? pointsDebounced : undefined,
      }),
    enabled: items.length > 0,
    retry: false,
    placeholderData: keepPreviousData,
  })
  const quote = quoteQuery.data
  const quoteError = quoteQuery.isError
    ? quoteQuery.error instanceof Error
      ? quoteQuery.error.message
      : t('quote.invalid')
    : null

  const couponDiscount = quote?.remise ?? 0
  const loyaltyDiscount = quote?.remiseFidelite ?? 0
  const shipping =
    quote?.fraisLivraison ?? calcShipping(sub, values.gouvernorat || undefined)
  const total = quote?.total ?? sub + shipping
  const pointsBalance = quote?.soldePoints ?? user?.pointsFidelite ?? 0

  const applyCoupon = () => {
    const code = (values.couponCode ?? '').trim().toUpperCase()
    setAppliedCoupon(code)
    if (code) sessionStorage.setItem('pourl_coupon', code)
    else sessionStorage.removeItem('pourl_coupon')
  }
  const removeCoupon = () => {
    setValue('couponCode', '')
    setAppliedCoupon('')
    sessionStorage.removeItem('pourl_coupon')
  }

  const steps = useMemo(
    () =>
      [
        { n: 1 as const, label: t('checkout.stepContact') },
        { n: 2 as const, label: t('checkout.stepDelivery') },
        { n: 3 as const, label: t('checkout.stepConfirm') },
      ] as const,
    [t],
  )

  if (items.length === 0) {
    return (
      <section className="page-shell animate-fade">
        <PageMasthead
          eyebrow={t('checkout.eyebrow')}
          title={t('checkout.title')}
          lead={t('checkout.payNote')}
        />
        <EmptyState
          icon="bag"
          title={t('cart.empty')}
          action={
            <Link to={lp('/panier')} className="btn-outline mt-2 inline-flex btn-icon">
              <Icon name="bag" size={14} />
              {t('cart.viewCart')}
            </Link>
          }
        />
      </section>
    )
  }

  const goNext = async () => {
    if (step === 1) {
      const ok = await trigger(['nom', 'telephone', 'email'])
      if (ok) setStep(2)
      return
    }
    if (step === 2) {
      const ok = await trigger(['adresse', 'gouvernorat'])
      if (ok) setStep(3)
    }
  }

  const onSubmit = handleSubmit(async (data) => {
    setSubmitError(null)
    try {
      const order = await createOrder({
        invite: {
          nom: data.nom.trim(),
          telephone: data.telephone.trim(),
          adresse: data.adresse.trim(),
          gouvernorat: data.gouvernorat.trim(),
          email: data.email?.trim() || undefined,
          notes: data.notes?.trim() || undefined,
        },
        items: items.map((i) => ({
          productId: i.productId,
          variantSku: i.variantSku,
          quantite: i.quantite,
        })),
        couponCode: data.couponCode?.trim() || undefined,
        paiement: data.paiement,
        lang: i18n.language as 'fr' | 'en' | 'ar',
        pointsUtilises:
          user && (quote?.pointsUtilises ?? 0) > 0
            ? quote?.pointsUtilises
            : undefined,
      })
      sessionStorage.removeItem('pourl_coupon')
      void qc.invalidateQueries({ queryKey: ['loyalty'] })
      void qc.invalidateQueries({ queryKey: ['my-orders'] })
      await clear()
      navigate(
        lp(
          `/commande/${order.numero}?tel=${encodeURIComponent(order.invite.telephone)}`,
        ),
      )
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('checkout.error'))
    }
  })

  return (
    <section className="page-shell animate-fade checkout-page">
      <PageMasthead
        eyebrow={t('checkout.eyebrow')}
        title={t('checkout.title')}
        lead={t('checkout.payNote')}
        stamp="cod"
        meta={<span className="pill pill-ink">{items.length}</span>}
      />

      <Reveal as="ol" className="checkout-steps" variant="fade">
        {steps.map((s) => (
          <li
            key={s.n}
            className={`checkout-step${step === s.n ? ' is-active' : ''}${step > s.n ? ' is-done' : ''}`}
          >
            <span className="checkout-step-num">
              {step > s.n ? <Icon name="check" size={12} /> : s.n}
            </span>
            <span className="hidden sm:inline">{s.label}</span>
          </li>
        ))}
      </Reveal>

      <form className="checkout-layout" onSubmit={(e) => void onSubmit(e)} noValidate>
        <div className="checkout-form surface">
          {step === 1 && (
            <fieldset className="checkout-fieldset">
              <legend className="eyebrow !text-[var(--color-ink)]">
                {t('checkout.stepContact')}
              </legend>
              <Input
                label={t('checkout.name')}
                autoComplete="name"
                error={errors.nom ? t('checkout.error') : undefined}
                {...register('nom')}
              />
              <Input
                label={t('checkout.phone')}
                type="tel"
                autoComplete="tel"
                placeholder="+216 …"
                error={errors.telephone ? t('checkout.error') : undefined}
                {...register('telephone')}
              />
              <Input
                label={t('checkout.email')}
                type="email"
                autoComplete="email"
                {...register('email')}
              />
              <Button
                type="button"
                variant="primary"
                className="mt-2 btn-liquid"
                onClick={() => void goNext()}
                icon={<Icon name="arrowRight" size={14} className="btn-arrow" />}
              >
                {t('checkout.next')}
              </Button>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="checkout-fieldset">
              <legend className="eyebrow !text-[var(--color-ink)]">
                {t('checkout.stepDelivery')}
              </legend>
              {user?.adresses && user.adresses.length > 0 ? (
                <div className="mb-4 grid gap-2">
                  <p className="eyebrow !text-[var(--color-ink)]">
                    {t('checkout.savedAddresses')}
                  </p>
                  {user.adresses.map((a, idx) => (
                    <button
                      key={`${a.label}-${idx}`}
                      type="button"
                      className={`address-card text-start${
                        values.adresse === a.adresse &&
                        values.gouvernorat === a.gouvernorat
                          ? ' is-selected'
                          : ''
                      }`}
                      onClick={() => {
                        setValue('adresse', a.adresse)
                        setValue('gouvernorat', a.gouvernorat)
                        if (a.telephone) setValue('telephone', a.telephone)
                      }}
                    >
                      <p className="font-display font-bold">
                        {a.label}
                        {a.isDefault ? (
                          <span className="ms-2 text-xs font-normal text-soft">
                            ({t('account.defaultAddress')})
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-1 text-sm">{a.adresse}</p>
                      <p className="text-sm text-soft">{a.gouvernorat}</p>
                    </button>
                  ))}
                </div>
              ) : null}
              <label className={`field${errors.adresse ? ' has-error' : ''}`}>
                <span>{t('checkout.address')}</span>
                <textarea
                  rows={3}
                  autoComplete="street-address"
                  {...register('adresse')}
                />
              </label>
              <Select
                label={t('checkout.governorate')}
                error={errors.gouvernorat ? t('checkout.error') : undefined}
                options={[
                  { value: '', label: t('checkout.governoratePlaceholder') },
                  ...GOVERNORATES.map((g) => ({ value: g, label: g })),
                ]}
                {...register('gouvernorat')}
              />
              <label className="field">
                <span>{t('checkout.notes')}</span>
                <textarea rows={2} {...register('notes')} />
              </label>
              <div className="mt-2 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  icon={<Icon name="arrowLeft" size={14} />}
                >
                  {t('checkout.back')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  className="btn-liquid"
                  onClick={() => void goNext()}
                  icon={<Icon name="arrowRight" size={14} className="btn-arrow" />}
                >
                  {t('checkout.next')}
                </Button>
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <fieldset className="checkout-fieldset">
              <legend className="eyebrow !text-[var(--color-ink)]">
                {t('checkout.stepConfirm')}
              </legend>
              <div className="coupon-apply">
                <Input
                  label={t('checkout.coupon')}
                  placeholder="BIENVENUE10"
                  {...register('couponCode', {
                    setValueAs: (v: string) => v?.toUpperCase?.() ?? v,
                  })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      applyCoupon()
                    }
                  }}
                />
                <div className="coupon-apply-actions">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={applyCoupon}
                    disabled={quoteQuery.isFetching}
                  >
                    {quoteQuery.isFetching ? t('quote.checking') : t('quote.apply')}
                  </Button>
                  {appliedCoupon ? (
                    <Button type="button" variant="ghost" onClick={removeCoupon}>
                      {t('quote.remove')}
                    </Button>
                  ) : null}
                </div>
              </div>
              {appliedCoupon && quote && couponDiscount > 0 ? (
                <p className="product-feedback is-ok" role="status">
                  {t('quote.applied', {
                    code: quote.couponCode ?? appliedCoupon,
                    amount: formatPrice(couponDiscount, i18n.language),
                  })}
                </p>
              ) : null}
              {quoteError ? (
                <p className="product-feedback" role="alert">
                  {quoteError}
                </p>
              ) : null}

              {user ? (
                <div className="loyalty-redeem">
                  <p className="eyebrow !text-[var(--color-ink)]">
                    {t('quote.loyaltyTitle')}
                  </p>
                  <p className="text-sm text-soft">
                    {t('quote.loyaltyBalance', {
                      points: pointsBalance,
                      value: formatPrice(pointsBalance * 50, i18n.language),
                    })}
                  </p>
                  {pointsBalance > 0 ? (
                    <div className="loyalty-redeem-row">
                      <label className="field">
                        <span>{t('quote.pointsToUse')}</span>
                        <input
                          type="number"
                          min={0}
                          max={pointsBalance}
                          value={pointsRequested || ''}
                          placeholder="0"
                          onChange={(e) =>
                            setPointsRequested(
                              Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            )
                          }
                        />
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setPointsRequested(pointsBalance)}
                      >
                        {t('quote.useMax')}
                      </Button>
                    </div>
                  ) : null}
                  {(quote?.pointsGagnes ?? 0) > 0 ? (
                    <p className="text-xs text-soft">
                      {t('quote.earn', { points: quote?.pointsGagnes })}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs text-soft">
                  <Link to={lp('/connexion')} className="underline">
                    {t('quote.loginForPoints')}
                  </Link>
                </p>
              )}

              <fieldset className="checkout-pay-options">
                <legend className="eyebrow !text-[var(--color-ink)] mb-2">
                  {t('checkout.payment')}
                </legend>
                <Controller
                  name="paiement"
                  control={control}
                  render={({ field }) => (
                    <>
                      <label className="pay-option">
                        <input
                          type="radio"
                          checked={field.value === 'cod'}
                          onChange={() => field.onChange('cod')}
                        />
                        <span>{t('checkout.cod')}</span>
                      </label>
                      <label className="pay-option">
                        <input
                          type="radio"
                          checked={field.value === 'online'}
                          onChange={() => field.onChange('online')}
                        />
                        <span>{t('checkout.online')}</span>
                      </label>
                    </>
                  )}
                />
              </fieldset>
              <dl className="checkout-review">
                <div>
                  <dt>{t('checkout.name')}</dt>
                  <dd>{values.nom}</dd>
                </div>
                <div>
                  <dt>{t('checkout.phone')}</dt>
                  <dd>{values.telephone}</dd>
                </div>
                <div>
                  <dt>{t('checkout.address')}</dt>
                  <dd>
                    {values.adresse}
                    <br />
                    {values.gouvernorat}
                  </dd>
                </div>
              </dl>
              {submitError && <p className="error-state !mt-0">{submitError}</p>}
              <div className="mt-2 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  icon={<Icon name="arrowLeft" size={14} />}
                >
                  {t('checkout.back')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="btn-liquid"
                  loading={isSubmitting}
                  icon={<Icon name="check" size={16} />}
                >
                  {isSubmitting ? t('checkout.placing') : t('checkout.placeOrder')}
                </Button>
              </div>
            </fieldset>
          )}
        </div>

        <aside className="cart-summary">
          <h2 className="eyebrow !text-[var(--color-ink)]">{t('cart.summary')}</h2>
          <ul className="mt-4 space-y-3">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0">
                  {item.titre}{' '}
                  <span className="text-soft">
                    ×{item.quantite} · {item.taille}/{item.couleur}
                  </span>
                </span>
                <span className="shrink-0 font-semibold">
                  {formatPrice(item.prix * item.quantite, i18n.language)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-[var(--color-line)] pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-soft">{t('cart.subtotal')}</span>
              <span className="font-semibold">
                {formatPrice(sub, i18n.language)}
              </span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between">
                <span className="text-soft">
                  {t('checkout.discount')}
                  {quote?.couponCode ? ` (${quote.couponCode})` : ''}
                </span>
                <span className="font-semibold">
                  −{formatPrice(couponDiscount, i18n.language)}
                </span>
              </div>
            )}
            {loyaltyDiscount > 0 && (
              <div className="flex justify-between">
                <span className="text-soft">{t('quote.loyaltyDiscount')}</span>
                <span className="font-semibold">
                  −{formatPrice(loyaltyDiscount, i18n.language)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-soft">{t('cart.shipping')}</span>
              <span className="font-semibold">
                {shipping === 0
                  ? t('cart.shippingFree')
                  : formatPrice(shipping, i18n.language)}
              </span>
            </div>
            <div className="cart-summary-total">
              <span>{t('cart.total')}</span>
              <span>{formatPrice(total, i18n.language)}</span>
            </div>
            <p className="text-xs text-soft">{t('quote.couponHintLive')}</p>
          </div>
        </aside>
      </form>
    </section>
  )
}
