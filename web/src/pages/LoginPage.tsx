import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { BRAND_LOGO_WIDTHS } from '../lib/brand'
import { PageLoader } from '../components/PageLoader'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { Button, Input } from '../components/ui'
import { useLocalePath } from '../hooks/useLocalePath'
import { ApiError, apiErrorMessage } from '../lib/apiErrors'
import { loginSchema, type LoginValues } from '../lib/schemas'
import { useAuthStore } from '../store/authStore'

const AUTH_VISUAL =
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80'

export default function LoginPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)
  const bootstrap = useAuthStore((s) => s.bootstrap)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  if (!hydrated) return <PageLoader />
  if (user) {
    return (
      <Navigate
        to={lp(user.role === 'admin' ? '/admin' : '/compte')}
        replace
      />
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const next = await login(values.email, values.password)
      navigate(lp(next.role === 'admin' ? '/admin' : '/compte'), {
        replace: true,
      })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_CREDENTIALS') {
        setFormError(t('auth.invalidCredentials'))
      } else if (err instanceof ApiError && err.code === 'ACCOUNT_DISABLED') {
        setFormError(t('auth.accountDisabled'))
      } else {
        setFormError(apiErrorMessage(err, t, 'auth.loginError'))
      }
    }
  })

  return (
    <div className="auth-split animate-fade">
      <aside className="auth-split-visual" aria-hidden="true">
        <img
          className="auth-split-photo"
          src={AUTH_VISUAL}
          alt=""
          width={900}
          height={1200}
          fetchPriority="high"
        />
        <div className="auth-split-visual-veil" />
        <div className="auth-split-visual-inner">
          <Picture className="auth-logo" src="/brand/logo-light.png" widths={BRAND_LOGO_WIDTHS} sizes="14rem" alt="" width={865} height={887} priority />
        </div>
      </aside>

      <div className="auth-split-form">
        <Reveal as="section" className="auth-page" variant="fade">
          <PageMasthead
            title={t('auth.loginTitle')}
            lead={t('auth.loginLead')}
          />
          <form className="auth-form surface" onSubmit={(e) => void onSubmit(e)} noValidate>
            <Input
              label={t('auth.email')}
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              error={errors.email ? t('auth.loginError') : undefined}
              {...register('email')}
            />
            <div className={`field${formError || errors.password ? ' has-error' : ''}`}>
              <span id="login-password-label">{t('auth.password')}</span>
              <div className="password-input-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-labelledby="login-password-label"
                  aria-invalid={Boolean(formError || errors.password)}
                  aria-describedby={formError ? 'login-password-error' : undefined}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={t(
                    showPassword ? 'auth.hidePassword' : 'auth.showPassword',
                  )}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  <Icon name="eye" size={17} />
                </button>
              </div>
              {formError && (
                <span id="login-password-error" className="field-error" role="alert">
                  {formError}
                </span>
              )}
            </div>
            <p className="text-sm">
              <Link to={lp('/mot-de-passe-oublie')} className="underline text-soft">
                {t('auth.forgotLink')}
              </Link>
            </p>
            <Button type="submit" variant="primary" className="btn-liquid" loading={isSubmitting} icon={<Icon name="user" size={16} />}>
              {isSubmitting ? t('auth.loggingIn') : t('auth.login')}
            </Button>
          </form>
          <p className="auth-switch">
            {t('auth.noAccount')}{' '}
            <Link to={lp('/inscription')}>{t('auth.register')}</Link>
          </p>
        </Reveal>
      </div>
    </div>
  )
}
