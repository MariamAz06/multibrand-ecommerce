import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageMasthead } from '../components/PageMasthead'
import { useLocalePath } from '../hooks/useLocalePath'
import { forgotPasswordApi } from '../lib/api'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [devToken, setDevToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMsg(null)
    setDevToken(null)
    try {
      const res = await forgotPasswordApi(email.trim())
      setMsg(res.message || t('auth.forgotSent'))
      if (res.devResetToken) setDevToken(res.devResetToken)
    } catch (err) {
      setMsg(err instanceof Error ? err.message : t('auth.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="page-shell animate-fade auth-page-wrap">
      <PageMasthead
        eyebrow={t('auth.eyebrow')}
        title={t('auth.forgotTitle')}
        lead={t('auth.forgotLead')}
        stamp="pwd"
      />
      <form className="auth-form surface mt-4 max-w-md p-6" onSubmit={(e) => void onSubmit(e)}>
        <label className="field">
          <span>{t('auth.email')}</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {msg ? <p className="text-sm text-soft">{msg}</p> : null}
        {devToken ? (
          <p className="text-sm">
            <Link
              className="underline"
              to={lp(`/reinitialiser-mot-de-passe?token=${encodeURIComponent(devToken)}`)}
            >
              {t('auth.devResetLink')}
            </Link>
          </p>
        ) : null}
        <button
          type="submit"
          className="btn-primary btn-icon btn-liquid"
          disabled={loading}
        >
          <Icon name="mail" size={16} />
          {loading ? t('auth.loading') : t('auth.forgotSubmit')}
        </button>
        <p className="auth-switch">
          <Link to={lp('/connexion')}>{t('auth.loginTitle')}</Link>
        </p>
      </form>
    </section>
  )
}
