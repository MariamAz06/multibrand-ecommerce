import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { LocaleSync } from './components/LocaleSync'
import { PageLoader } from './components/PageLoader'
import './i18n'

const HomePage = lazy(() => import('./pages/HomePage'))
const CategoryPage = lazy(() => import('./pages/CategoryPage'))
const ProductPage = lazy(() => import('./pages/ProductPage'))
const BrandsPage = lazy(() => import('./pages/BrandsPage'))
const BrandPage = lazy(() => import('./pages/BrandPage'))
const CartPage = lazy(() => import('./pages/CartPage'))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'))
const OrderConfirmationPage = lazy(() => import('./pages/OrderConfirmationPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function PageFallback() {
  return <PageLoader />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/fr" replace />} />

            <Route path="/:lang" element={<Layout />}>
              <Route element={<LocaleSync />}>
                <Route index element={<HomePage />} />
                <Route path="marques" element={<BrandsPage />} />
                <Route path="marques/:slug" element={<BrandPage />} />
                <Route path="panier" element={<CartPage />} />
                <Route path="checkout" element={<CheckoutPage />} />
                <Route path="commande/:numero" element={<OrderConfirmationPage />} />
                <Route path="connexion" element={<LoginPage />} />
                <Route path="inscription" element={<RegisterPage />} />
                <Route path="mot-de-passe-oublie" element={<ForgotPasswordPage />} />
                <Route
                  path="reinitialiser-mot-de-passe"
                  element={<ResetPasswordPage />}
                />
                <Route path="compte" element={<AccountPage />} />
                <Route path="favoris" element={<FavoritesPage />} />
                <Route path="admin" element={<AdminPage />} />
                <Route path=":genre/:type/:slug" element={<ProductPage />} />
                <Route path=":genre/:type" element={<CategoryPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/fr" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
