import { lazy, Suspense, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import { AuthBootstrap } from './AuthBootstrap'
import { Header } from './Header'
import { Icon, type IconName } from './Icon'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ScrollProgress } from './ScrollProgress'
import { ScrollManager } from './ScrollManager'
import { BottomNav } from './BottomNav'
import { CartAddedListener } from './CartAddedListener'
import { CartSync } from './CartSync'
import { CommandPalette } from './CommandPalette'
import { Picture } from './Picture'
import { BRAND_LOGO_WIDTHS } from '../lib/brand'
import { ToastProvider } from './ui'

const CartDrawer = lazy(() =>
  import('./CartDrawer').then((m) => ({ default: m.CartDrawer })),
)

const CONTACT_EMAIL = 'contact@pourl.tn'
const CURRENT_YEAR = new Date().getFullYear()

const SOCIAL: { label: string; href: string; icon: IconName }[] = [
  { label: 'instagram', href: 'https://www.instagram.com/', icon: 'instagram' },
  { label: 'facebook', href: 'https://www.facebook.com/', icon: 'facebook' },
  { label: 'tiktok', href: 'https://www.tiktok.com/', icon: 'tiktok' },
]

const TRUST: { key: 'shipping' | 'cod' | 'returns'; icon: IconName }[] = [
  { key: 'shipping', icon: 'truck' },
  { key: 'cod', icon: 'shield' },
  { key: 'returns', icon: 'refresh' },
]

function mailto(subject: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
}

export function Layout() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const location = useLocation()
  const pathParts = location.pathname.split('/').filter(Boolean)
  const isHome = pathParts.length <= 1
  const isAdmin = pathParts[1] === 'admin'
  const [email, setEmail] = useState('')

  // Pas de service d'envoi de newsletter : l'inscription ouvre un email pré-rempli
  // vers la boutique plutôt que d'afficher un faux message de succès.
  const onSubscribe = (e: FormEvent) => {
    e.preventDefault()
    const address = email.trim()
    if (!address) return
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      t('footer.newsletter'),
    )}&body=${encodeURIComponent(address)}`
    setEmail('')
  }

  if (isAdmin) {
    return (
      <div className="site-shell layout-admin">
        <ScrollManager />
        <AuthBootstrap />
        <main key={location.pathname} className="site-main flex-1">
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <ToastProvider>
    <div
      className={`site-shell${isHome ? ' layout-home' : ' layout-inner'}`}
    >
      <ScrollManager />
      <ScrollProgress />
      <AuthBootstrap />
      <CartSync />
      <CartAddedListener />
      <CommandPalette />
      <Header />
      <main key={location.pathname} className="site-main flex-1 page-enter">
        <Outlet />
      </main>

      <div className="trust-bar" role="note">
        <div className="trust-bar-inner">
          {TRUST.map((item) => (
            <span key={item.key} className="trust-bar-item">
              <Icon name={item.icon} size={15} className="trust-bar-icon" />
              {t(`trust.${item.key}`)}
            </span>
          ))}
        </div>
      </div>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="site-footer-col site-footer-col--brand">
            <Picture
              className="site-footer-logo"
              src="/brand/logo-light.png"
              widths={BRAND_LOGO_WIDTHS}
              sizes="(min-width: 900px) 25vw, calc(100vw - 3rem)"
              alt={t('brand')}
              width={865}
              height={887}
            />
            <p className="eyebrow mt-4">{t('home.season')}</p>
            <p className="site-footer-copy mt-3">{t('footer.line')}</p>
            <ul className="footer-social" aria-label={t('nav.social')}>
              {SOCIAL.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="footer-social-link"
                  >
                    <Icon name={s.icon} size={16} />
                    <span>{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav
            className="site-footer-col"
            aria-labelledby="footer-shop-title"
          >
            <h2 id="footer-shop-title" className="site-footer-title">
              {t('footer.shop')}
            </h2>
            <ul className="site-footer-list">
              <li>
                <Link className="site-footer-link" to={lp('/femme/vetements')}>
                  {t('genres.femme')}
                </Link>
              </li>
              <li>
                <Link className="site-footer-link" to={lp('/homme/vetements')}>
                  {t('genres.homme')}
                </Link>
              </li>
              <li>
                <Link className="site-footer-link" to={lp('/enfant/vetements')}>
                  {t('genres.enfant')}
                </Link>
              </li>
            </ul>
          </nav>

          <nav
            className="site-footer-col"
            aria-labelledby="footer-help-title"
          >
            <h2 id="footer-help-title" className="site-footer-title">
              {t('footer.help')}
            </h2>
            <ul className="site-footer-list">
              <li>
                <a
                  className="site-footer-link"
                  href={mailto(t('footer.shipping'))}
                >
                  {t('footer.shipping')}
                </a>
              </li>
              <li>
                <a
                  className="site-footer-link"
                  href={mailto(t('footer.returns'))}
                >
                  {t('footer.returns')}
                </a>
              </li>
              <li>
                <a
                  className="site-footer-link"
                  href={mailto(t('footer.sizes'))}
                >
                  {t('footer.sizes')}
                </a>
              </li>
              <li>
                <a
                  className="site-footer-link"
                  href={mailto(t('footer.contact'))}
                >
                  {t('footer.contact')}
                </a>
              </li>
            </ul>
          </nav>

          <nav
            className="site-footer-col"
            aria-labelledby="footer-brand-title"
          >
            <h2 id="footer-brand-title" className="site-footer-title">
              {t('footer.brandCol')}
            </h2>
            <ul className="site-footer-list">
              <li>
                <Link className="site-footer-link" to={lp('/marques')}>
                  {t('nav.brands')}
                </Link>
              </li>
              <li>
                <Link className="site-footer-link" to={lp('/favoris')}>
                  {t('account.favorites')}
                </Link>
              </li>
              <li>
                <Link className="site-footer-link" to={lp('/panier')}>
                  {t('nav.bag')}
                </Link>
              </li>
            </ul>
          </nav>

          <div className="site-footer-col site-footer-col--newsletter footer-newsletter">
            <h2 className="site-footer-title">{t('footer.newsletter')}</h2>
            <form className="footer-newsletter-form" onSubmit={onSubscribe}>
              <label className="sr-only" htmlFor="footer-email">
                {t('footer.emailPlaceholder')}
              </label>
              <input
                id="footer-email"
                type="email"
                required
                autoComplete="email"
                className="footer-newsletter-input"
                placeholder={t('footer.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-icon">
                <Icon name="mail" size={16} />
                {t('footer.subscribe')}
              </button>
            </form>
          </div>
        </div>

        <div className="site-footer-bottom">
          <div className="site-footer-meta">
            <span>{t('footer.cod')}</span>
            <span>{t('common.currency')}</span>
          </div>
          <LanguageSwitcher />
          <ul className="site-footer-legal">
            <li>© {CURRENT_YEAR} {t('brand')}</li>
            <li>{t('footer.legal')}</li>
            <li>{t('footer.privacy')}</li>
            <li>{t('footer.terms')}</li>
          </ul>
        </div>
      </footer>
      <Suspense fallback={null}>
        <CartDrawer />
      </Suspense>
      <BottomNav />
    </div>
    </ToastProvider>
  )
}
