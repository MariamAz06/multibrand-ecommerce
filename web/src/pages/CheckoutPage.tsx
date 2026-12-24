import { zodResolver } from '@hookform/resolvers/zod'
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { FreeShippingProgress } from '../components/FreeShippingProgress'
import { Icon } from '../components/Icon'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { Button, Input, Select, Textarea } from '../components/ui'
import { useLocalePath } from '../hooks/useLocalePath'
import { createOrder, quoteOrder } from '../lib/api'
import { apiErrorCode, apiErrorMessage, isCouponError } from '../lib/apiErrors'
import { formatPrice } from '../lib/format'
import { progressStyle } from '../lib/motion'
import { GOVERNORATES } from '../lib/governorates'
import { formatTunisianPhone, normalizeTunisianPhone } from '../lib/phone'
import { checkoutSchema, type CheckoutValues } from '../lib/schemas'
import { calcShipping, freeShippingProgress } from '../lib/shipping'
import { useAuthStore } from '../store/authStore'
import { useCartStore } from '../store/cartStore'

type Step = 1 | 2 | 3

const STEP_FIELDS: Record<1 | 2, Array<keyof CheckoutValues>> = {
  1: ['nom', 'telephone', 'email'],
  2: ['adresse', 'gouvernorat'],
}

export default function CheckoutPage() {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const { items, sousTotal, count, clear } = useCartStore()
  const [step, setStep] = useState<Step>(1)
  const [submitError, setSubmitError] = useState<unknown>(null)
  const submitLock = useRef(false)
  const legendRef = useRef<HTMLLegendElement>(null)
  const focusLegendOnStep = useRef(false)
  const submitErrorRef = useRef<HTMLDivElement>(null)

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    setFocus,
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
    // Premier contrôle à la sortie du champ, puis à chaque frappe
    mode: 'onTouched',
  })

  const fieldError = (name: keyof CheckoutValues) => {
    const key = errors[name]?.message
    return key ? t(key) : undefined
  }

  useEffect(() => {
    if (!user) return
    setValue('nom', user.nom)
    setValue('telephone', user.telephone ? formatTunisianPhone(user.telephone) : '')
    setValue('email', user.email)
    const def = user.adresses?.find((a) => a.isDefault) ?? user.adresses?.[0]
    if (def) {
      setValue('adresse', def.adresse)
      setValue('gouvernorat', def.gouvernorat)
    }
  }, [user, setValue])

  useEffect(() => {
    if (!focusLegendOnStep.current) return
    focusLegendOnStep.current = false
    legendRef.current?.focus()
  }, [step])

  useEffect(() => {
    if (submitError) submitErrorRef.current?.focus()
  }, [submitError])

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
  const quoteErr = quoteQuery.isError ? quoteQuery.error : null
  const quoteCouponError = isCouponError(quoteErr)
  const quoteErrorMessage = quoteErr
    ? apiErrorMessage(quoteErr, t, 'checkout.quoteError')
    : null

  const couponDiscount = quote?.remise ?? 0
  const loyaltyDiscount = quote?.remiseFidelite ?? 0
  // Le seuil de livraison offerte s'applique après remises (comme l'API)
  const netAmount = Math.max(0, sub - couponDiscount - loyaltyDiscount)
  // Tant que le devis du gouvernorat choisi n'est pas revenu, on affiche l'estimation locale
  const quoteIsCurrent = Boolean(quote) && !quoteQuery.isPlaceholderData
  const shipping =
    quoteIsCurrent && quote
      ? quote.fraisLivraison
      : calcShipping(netAmount, values.gouvernorat || undefined)
  const total = quoteIsCurrent && quote ? quote.total : netAmount + shipping
  const pointsBalance = quote?.soldePoints ?? user?.pointsFidelite ?? 0
  const shippingLabel =
    shipping === 0
      ? t('cart.shippingFree')
      : values.gouvernorat
        ? formatPrice(shipping, i18n.language)
        : t('checkout.shippingFrom', { amount: formatPrice(shipping, i18n.language) })
  const governorateLabel = (g: string) => t(`governorates.${g}`, { defaultValue: g })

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

  const goToStep = (n: Step) => {
    focusLegendOnStep.current = true
    setStep(n)
  }

  const goNext = async () => {
    if (step === 3) return
    const ok = await trigger(STEP_FIELDS[step], { shouldFocus: true })
    if (ok) {
      goToStep(step === 1 ? 2 : 3)
      return
    }
    // Champs marqués « touchés » pour que l'erreur se mette à jour dès la frappe suivante
    for (const field of STEP_FIELDS[step]) {
      setValue(field, getValues(field), { shouldTouch: true })
    }
  }

  const onValid = async (data: CheckoutValues) => {
    setSubmitError(null)
    try {
      const order = await createOrder({
        invite: {
          nom: data.nom.trim(),
          telephone: normalizeTunisianPhone(data.telephone) ?? data.telephone.trim(),
          adresse: data.adresse.trim(),
          gouvernorat: data.gouvernorat,
          email: data.email?.trim() || undefined,
          notes: data.notes?.trim() || undefined,
        },
        items: items.map((i) => ({
          productId: i.productId,
          variantSku: i.variantSku,
          quantite: i.quantite,
        })),
        couponCode: appliedCoupon || undefined,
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
      setSubmitError(err)
    }
  }

  /** Champ invalide sur une étape précédente : on y retourne et on le focalise */
  const onInvalid = (errs: FieldErrors<CheckoutValues>) => {
    const field = [...STEP_FIELDS[1], ...STEP_FIELDS[2]].find((f) => errs[f])
    if (!field) return
    setStep(STEP_FIELDS[1].includes(field) ? 1 : 2)
    window.setTimeout(() => setFocus(field), 0)
  }

  const onFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    // « Entrée » dans un champ des étapes 1-2 passe à l'étape suivante au lieu de commander
    if (step < 3) {
      e.preventDefault()
      void goNext()
      return
    }
    // Verrou posé avant handleSubmit : un 2e appel remettrait isSubmitting à false trop tôt
    if (submitLock.current) {
      e.preventDefault()
      return
    }
    submitLock.current = true
    void handleSubmit(onValid, onInvalid)(e).finally(() => {
      submitLock.current = false
    })
  }

  const telephoneField = register('telephone', {
    onBlur: (e: { target: { value: string } }) => {
      const formatted = formatTunisianPhone(e.target.value)
      if (formatted !== e.target.value) {
        setValue('telephone', formatted, { shouldValidate: true })
      }
    },
  })

  return (
    <section className="page-shell animate-fade checkout-page">
      <PageMasthead
        eyebrow={t('checkout.eyebrow')}
        title={t('checkout.title')}
        lead={t('checkout.payNote')}
        stamp="cod"
        meta={
          <span className="pill pill-ink">{t('cart.itemCount', { count: count() })}</span>
        }
      />

      <Reveal as="ol" className="checkout-steps" variant="fade">
        {steps.map((s) => (
          <li
            key={s.n}
            className={`checkout-step${step === s.n ? ' is-active' : ''}${step > s.n ? ' is-done' : ''}`}
            aria-current={step === s.n ? 'step' : undefined}
          >
            <span className="checkout-step-num">
              {step > s.n ? <Icon name="check" size={12} /> : s.n}
            </span>
            <span>{s.label}</span>
          </li>
        ))}
      </Reveal>

      <form className="checkout-layout" onSubmit={onFormSubmit} noValidate>
        <div className="checkout-form surface">
          {step === 1 && (
            <fieldset className="checkout-fieldset">
              <legend
                ref={legendRef}
                tabIndex={-1}
                className="eyebrow !text-[var(--color-ink)]"
              >
                {t('checkout.stepContact')}
              </legend>
              <Input
                label={t('checkout.name')}
                autoComplete="name"
                aria-required="true"
                error={fieldError('nom')}
                {...register('nom')}
              />
              <Input
                label={t('checkout.phone')}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-required="true"
                placeholder="+216 20 123 456"
                hint={t('checkout.phoneHint')}
                error={fieldError('telephone')}
                {...telephoneField}
              />
              <Input
                label={t('checkout.email')}
                type="email"
                autoComplete="email"
                error={fieldError('email')}
                {...register('email')}
              />
              <Button
                type="submit"
                variant="primary"
                className="mt-2 btn-liquid"
                icon={<Icon name="arrowRight" size={14} className="btn-arrow" />}
              >
                {t('checkout.next')}
              </Button>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="checkout-fieldset">
              <legend
                ref={legendRef}
                tabIndex={-1}
                className="eyebrow !text-[var(--color-ink)]"
              >
                {t('checkout.stepDelivery')}
              </legend>
              {user?.adresses && user.adresses.length > 0 ? (
                <div className="mb-4 grid gap-2">
                  <p className="eyebrow !text-[var(--color-ink)]">
                    {t('checkout.savedAddresses')}
                  </p>
                  {user.adresses.map((a, idx) => {
                    const selected =
                      values.adresse === a.adresse &&
                      values.gouvernorat === a.gouvernorat
                    return (
                      <button
                        key={`${a.label}-${idx}`}
                        type="button"
                        aria-pressed={selected}
                        className={`address-card text-start${selected ? ' is-selected' : ''}`}
                        onClick={() => {
                          setValue('adresse', a.adresse, { shouldValidate: true })
                          setValue('gouvernorat', a.gouvernorat, { shouldValidate: true })
                          if (a.telephone) {
                            setValue('telephone', formatTunisianPhone(a.telephone), {
                              shouldValidate: true,
                            })
                          }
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
                        <p className="text-sm text-soft">{governorateLabel(a.gouvernorat)}</p>
                      </button>
                    )
                  })}
                </div>
              ) : null}
              <Textarea
                label={t('checkout.address')}
                rows={3}
                autoComplete="street-address"
                aria-required="true"
                error={fieldError('adresse')}
                {...register('adresse')}
              />
              <Select
                label={t('checkout.governorate')}
                aria-required="true"
                error={fieldError('gouvernorat')}
                options={[
                  { value: '', label: t('checkout.governoratePlaceholder') },
                  ...GOVERNORATES.map((g) => ({ value: g, label: governorateLabel(g) })),
                ]}
                {...register('gouvernorat')}
              />
              <Textarea label={t('checkout.notes')} rows={2} {...register('notes')} />
              <div className="mt-2 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => goToStep(1)}
                  icon={<Icon name="arrowLeft" size={14} />}
                >
                  {t('checkout.back')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  className="btn-liquid"
                  icon={<Icon name="arrowRight" size={14} className="btn-arrow" />}
                >
                  {t('checkout.next')}
                </Button>
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <fieldset className="checkout-fieldset">
              <legend
                ref={legendRef}
                tabIndex={-1}
                className="eyebrow !text-[var(--color-ink)]"
              >
                {t('checkout.stepConfirm')}
              </legend>
              <div className="coupon-apply">
                <Input
                  label={t('checkout.coupon')}
                  placeholder="BIENVENUE10"
                  disabled={isSubmitting}
                  error={quoteCouponError && quoteErrorMessage ? quoteErrorMessage : undefined}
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
                    disabled={quoteQuery.isFetching || isSubmitting}
                  >
                    {quoteQuery.isFetching ? t('quote.checking') : t('quote.apply')}
                  </Button>
                  {appliedCoupon ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={removeCoupon}
                      disabled={isSubmitting}
                    >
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
                          disabled={isSubmitting}
                          onChange={(e) =>
                            setPointsRequested(
                              Math.min(
                                pointsBalance,
                                Math.max(0, Math.floor(Number(e.target.value) || 0)),
                              ),
                            )
                          }
                        />
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isSubmitting}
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

              <fieldset className="checkout-pay-options" disabled={isSubmitting}>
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
                          name={field.name}
                          checked={field.value === 'cod'}
                          onChange={() => field.onChange('cod')}
                        />
                        <span>{t('checkout.cod')}</span>
                      </label>
                      <label className="pay-option">
                        <input
                          type="radio"
                          name={field.name}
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
                  <dd dir="ltr">{values.telephone}</dd>
                </div>
                <div>
                  <dt>{t('checkout.address')}</dt>
                  <dd>
                    {values.adresse}
                    <br />
                    {values.gouvernorat ? governorateLabel(values.gouvernorat) : null}
                  </dd>
                </div>
              </dl>
              <div
                ref={submitErrorRef}
                tabIndex={-1}
                role="alert"
                className={submitError ? 'error-state !mt-0' : undefined}
              >
                {submitError ? (
                  <>
                    <p>{apiErrorMessage(submitError, t, 'checkout.error')}</p>
                    {apiErrorCode(submitError) === 'OUT_OF_STOCK' ? (
                      <Link to={lp('/panier')} className="mt-2 inline-flex underline">
                        {t('checkout.backToCart')}
                      </Link>
                    ) : null}
                  </>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => goToStep(2)}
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

        <aside className="cart-summary" aria-labelledby="checkout-summary-title">
          <h2 id="checkout-summary-title" className="eyebrow !text-[var(--color-ink)]">
            {t('cart.summary')}
          </h2>
          <ul className="mt-4 space-y-3">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0">
                  {item.titre}{' '}
                  <span className="text-soft">
                    ×{item.quantite} · {item.taille}/{colorLabel(t, item.couleur)}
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
            <div className="flex justify-between" data-testid="summary-shipping">
              <span className="text-soft">
                {t('cart.shipping')}
                {values.gouvernorat ? ` · ${governorateLabel(values.gouvernorat)}` : ''}
              </span>
              <span className="font-semibold">{shippingLabel}</span>
            </div>
            <FreeShippingProgress amount={netAmount} />
            <div className="cart-summary-total" data-testid="summary-total">
              <span>{t('cart.total')}</span>
              <span>{formatPrice(total, i18n.language)}</span>
            </div>
            <p className="sr-only" aria-live="polite">
              {t('cart.shipping')} : {shippingLabel}. {t('cart.total')} :{' '}
              {formatPrice(total, i18n.language)}
            </p>
            {quoteErrorMessage && !(quoteCouponError && step === 3) ? (
              <p className="product-feedback" role="alert">
                {quoteErrorMessage}
              </p>
            ) : null}
            <p className="text-xs text-soft">{t('quote.couponHintLive')}</p>
          </div>
        </aside>
      </form>

      <div className="checkout-mobile-bar" aria-hidden="true">
        <div className="checkout-mobile-bar-row">
          <span className="text-soft">
            {t('cart.shipping')} : {shippingLabel}
          </span>
          <strong>{formatPrice(total, i18n.language)}</strong>
        </div>
        <div className="free-shipping-track">
          <div
            className="free-shipping-bar"
            style={progressStyle(freeShippingProgress(netAmount).percent / 100)}
          />
        </div>
      </div>
    </section>
  )
}
