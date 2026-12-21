import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { subscribeStockAlert } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { Icon } from './Icon'

/** « Prévenez-moi » : affiché quand la variante sélectionnée est en rupture. */
export function StockAlertForm({
  slug,
  variantSku,
}: {
  slug: string
  variantSku: string
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const [email, setEmail] = useState(user?.email ?? '')
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mut = useMutation({
    mutationFn: () => subscribeStockAlert(slug, { variantSku, email: email.trim() }),
    onSuccess: (res) => {
      setError(null)
      setDone(res.alreadyInStock ? t('stockAlert.alreadyInStock') : t('stockAlert.done'))
    },
    onError: (err: Error) => {
      setDone(null)
      setError(err.message)
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setDone(null)
    mut.mutate()
  }

  return (
    <form className="stock-alert" onSubmit={onSubmit}>
      <p className="eyebrow !text-[var(--color-ink)]">{t('stockAlert.title')}</p>
      <p className="text-soft text-sm">{t('stockAlert.lead')}</p>
      <div className="stock-alert-row">
        <label className="field">
          <span className="sr-only">{t('stockAlert.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder={t('stockAlert.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button type="submit" className="btn-primary btn-icon" disabled={mut.isPending}>
          <Icon name="mail" size={14} />
          {t('stockAlert.submit')}
        </button>
      </div>
      {done ? <p className="product-feedback is-ok">{done}</p> : null}
      {error ? <p className="product-feedback">{error}</p> : null}
    </form>
  )
}
