import { useMutation } from '@tanstack/react-query'
import { useId, useState, type FormEvent, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { subscribeStockAlert } from '../lib/api'
import { apiErrorMessage } from '../lib/apiErrors'
import { useAuthStore } from '../store/authStore'
import { Icon } from './Icon'
import { Button, Input } from './ui'

/** « Prévenez-moi » : affiché quand la variante sélectionnée est en rupture. */
export function StockAlertForm({
  slug,
  variantSku,
  variantLabel,
  inputRef,
}: {
  slug: string
  variantSku: string
  variantLabel?: string
  inputRef?: Ref<HTMLInputElement>
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const titleId = useId()
  const inputId = useId()
  const [email, setEmail] = useState(user?.email ?? '')
  const [invalid, setInvalid] = useState(false)

  const mut = useMutation({
    mutationFn: () => subscribeStockAlert(slug, { variantSku, email: email.trim() }),
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!z.email().safeParse(email.trim()).success) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    mut.mutate()
  }

  const done = mut.isSuccess
    ? mut.data.alreadyInStock
      ? t('stockAlert.alreadyInStock')
      : t('stockAlert.done')
    : null

  return (
    <form className="stock-alert" onSubmit={onSubmit} noValidate aria-labelledby={titleId}>
      <p id={titleId} className="stock-alert__title">
        <Icon name="mail" size={15} />
        {t('stockAlert.title')}
      </p>
      <p className="text-soft text-sm">
        {variantLabel ? (
          <strong className="stock-alert__variant">{variantLabel} · </strong>
        ) : null}
        {t('stockAlert.lead')}
      </p>
      {done ? (
        <p className="stock-alert__done" role="status">
          <Icon name="check" size={14} />
          {done}
        </p>
      ) : (
        <div className="stock-alert-row">
          <Input
            ref={inputRef}
            id={inputId}
            type="email"
            autoComplete="email"
            inputMode="email"
            label={<span className="sr-only">{t('stockAlert.email')}</span>}
            placeholder={t('stockAlert.email')}
            value={email}
            error={invalid ? t('validation.emailInvalid') : undefined}
            onChange={(e) => {
              setEmail(e.target.value)
              if (invalid) setInvalid(false)
            }}
          />
          <Button type="submit" loading={mut.isPending} icon={<Icon name="mail" size={14} />}>
            {t('stockAlert.submit')}
          </Button>
        </div>
      )}
      {mut.isError ? (
        <p className="product-feedback" role="alert">
          {apiErrorMessage(mut.error, t, 'stockAlert.error')}
        </p>
      ) : null}
    </form>
  )
}
