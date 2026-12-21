import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageMasthead } from '../components/PageMasthead'
import { useLocalePath } from '../hooks/useLocalePath'
import { resetPasswordApi } from '../lib/api'

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const tokenFromUrl = params.get('token') ?? ''

  const [token, setToken] = useState(tokenFromUrl)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (password !== confirm) {
      setMsg(t('auth.passwordMismatch'))
      return
    }
    setLoading(true)
    try {
      await resetPasswordApi({ token: token.trim(), password })
      setMsg(t('auth.resetDone'))
      window.setTimeout(() => navigate(lp('/connexion')), 1200)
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
        title={t('auth.resetTitle')}
        lead={t('auth.resetLead')}
        stamp="new"
      />
      <form className="auth-form surface mt-4 max-w-md p-6" onSubmit={(e) => void onSubmit(e)}>
        {!tokenFromUrl ? (
          <label className="field">
            <span>{t('auth.resetToken')}</span>
            <input
              required
              minLength={20}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
        ) : null}
        <label className="field">
          <span>{t('auth.password')}</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="field">
          <span>{t('auth.passwordConfirm')}</span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {msg ? <p className="text-sm text-soft">{msg}</p> : null}
        <button
          type="submit"
          className="btn-primary btn-icon btn-liquid"
          disabled={loading}
        >
          <Icon name="check" size={16} />
          {loading ? t('auth.loading') : t('auth.resetSubmit')}
        </button>
        <p className="auth-switch">
          <Link to={lp('/connexion')}>{t('auth.loginTitle')}</Link>
        </p>
      </form>
    </section>
  )
}
