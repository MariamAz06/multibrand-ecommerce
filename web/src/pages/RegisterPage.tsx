import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Picture } from '../components/Picture'
import { BRAND_LOGO_WIDTHS } from '../lib/brand'
import { PageMasthead } from '../components/PageMasthead'
import { Reveal } from '../components/Reveal'
import { Button, Input } from '../components/ui'
import { useLocalePath } from '../hooks/useLocalePath'
import { ApiError, apiErrorMessage } from '../lib/apiErrors'
import { registerSchema, type RegisterValues } from '../lib/schemas'
import { useAuthStore } from '../store/authStore'

export default function RegisterPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const navigate = useNavigate()
  const registerUser = useAuthStore((s) => s.register)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      nom: '',
      email: '',
      telephone: '',
      password: '',
      confirm: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      await registerUser({
        nom: values.nom,
        email: values.email,
        password: values.password,
        telephone: values.telephone || undefined,
      })
      navigate(lp('/compte'))
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') {
        setError('email', { message: 'taken' })
        setFormError(t('auth.emailTaken'))
      } else {
        setFormError(apiErrorMessage(err, t, 'auth.registrationError'))
      }
    }
  })

  return (
    <div className="auth-split animate-fade">
      <aside className="auth-split-visual" aria-hidden="true">
        <div className="auth-split-visual-inner">
          <Picture className="auth-logo" src="/brand/logo-light.png" widths={BRAND_LOGO_WIDTHS} sizes="14rem" alt="" width={865} height={887} priority />
          <p className="eyebrow mt-6">{t('auth.eyebrow')}</p>
        </div>
      </aside>

      <div className="auth-split-form">
        <Reveal as="section" className="auth-page" variant="fade">
          <PageMasthead
            eyebrow={t('auth.eyebrow')}
            title={t('auth.registerTitle')}
            lead={t('auth.registerLead')}
          />
          <form
            className="auth-form surface"
            onSubmit={(e) => void onSubmit(e)}
            noValidate
          >
            <Input
              label={t('checkout.name')}
              autoComplete="name"
              error={errors.nom ? t('auth.registrationError') : undefined}
              {...register('nom')}
            />
            <Input
              label={t('auth.email')}
              type="email"
              autoComplete="email"
              error={
                errors.email?.message === 'taken'
                  ? t('auth.emailTaken')
                  : errors.email
                    ? t('auth.registrationError')
                    : undefined
              }
              {...register('email')}
            />
            <Input
              label={t('checkout.phone')}
              type="tel"
              autoComplete="tel"
              error={errors.telephone ? t('auth.registrationError') : undefined}
              {...register('telephone')}
            />
            <div className={`field${errors.password ? ' has-error' : ''}`}>
              <span id="register-password-label">{t('auth.password')}</span>
              <div className="password-input-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-labelledby="register-password-label"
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
            </div>
            <Input
              label={t('auth.confirmPassword')}
              type="password"
              autoComplete="new-password"
              error={
                errors.confirm
                  ? t('auth.passwordMismatch')
                  : undefined
              }
              {...register('confirm')}
            />
            {formError && !errors.email && (
              <p className="error-state !mt-0" role="alert">
                {formError}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              className="btn-liquid"
              loading={isSubmitting}
              icon={<Icon name="spark" size={16} />}
            >
              {isSubmitting ? t('auth.loading') : t('auth.register')}
            </Button>
          </form>
          <p className="auth-switch">
            {t('auth.hasAccount')}{' '}
            <Link to={lp('/connexion')}>{t('auth.login')}</Link>
          </p>
        </Reveal>
      </div>
    </div>
  )
}
