import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageLoader } from '../components/PageLoader'
import { ProductCard } from '../components/ProductCard'
import { useLocalePath } from '../hooks/useLocalePath'
import { fetchFavorites } from '../lib/api'
import { useAuthStore } from '../store/authStore'

export default function FavoritesPage() {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)

  const { data, isPending } = useQuery({
    queryKey: ['favorites', i18n.language],
    queryFn: () => fetchFavorites(i18n.language as 'fr' | 'en' | 'ar'),
    enabled: Boolean(user),
  })

  if (!hydrated) return <PageLoader />
  if (!user) return <Navigate to={lp('/connexion')} replace />

  return (
    <section className="page-shell account-page animate-fade">
      <header className="account-page-head">
        <h1>{t('account.favorites')}</h1>
        <p>{t('account.favoritesLead')}</p>
      </header>

      {isPending && <PageLoader />}

      {!isPending && (!data || data.length === 0) && (
        <EmptyState
          icon="heart"
          title={t('account.noFavorites')}
          body={t('account.favoritesLead')}
          action={
            <Link
              to={lp('/femme/vetements')}
              className="btn-primary mt-2 inline-flex btn-icon btn-liquid"
            >
              <Icon name="spark" size={16} />
              {t('cart.continueShopping')}
            </Link>
          }
        />
      )}

      {data && data.length > 0 && (
        <div className="product-grid mt-2">
          {data.map((p, i) => (
            <ProductCard key={p._id} product={p} index={i} />
          ))}
        </div>
      )}
    </section>
  )
}
