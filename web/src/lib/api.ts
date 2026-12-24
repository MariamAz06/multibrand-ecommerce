import i18n, { isAppLang, type AppLang } from '../i18n'
import type {
  AdminAdvancedStats,
  AdminBrand,
  AdminBrandPayload,
  AdminCoupon,
  AdminDashboard,
  AdminProduct,
  AdminReview,
  AdminUser,
  Brand,
  CatalogFacets,
  LoyaltySummary,
  MyReview,
  Quote,
  QuotePayload,
  RelatedProducts,
  ReviewSort,
  ReviewsPage,
  StockOverview,
  UpdateAdminCouponPayload,
  CartResponse,
  CreateAdminCouponPayload,
  CreateAdminProductPayload,
  CreateOrderPayload,
  Order,
  PaginatedProducts,
  Product,
  ProductCard,
  ProductFilters,
  ProductVariant,
  User,
  UserAddress,
} from '../types'
import { ApiError } from './apiErrors'
import { getSessionId } from './session'

/** Base API : relative (proxy Vite) ou URL absolue en prod. */
const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(
  /\/$/,
  '',
)

function currentLang(): AppLang {
  return isAppLang(i18n.language) ? i18n.language : 'fr'
}

function apiUrl(path: string) {
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_URL}${path}`
}

/** Client HTTP vers l'API NestJS (préfixe /api/v1) */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept-Language', currentLang())
  headers.set('X-Session-Id', getSessionId())

  const hasBody = options.body != null && options.body !== ''
  if (hasBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    credentials: 'include',
    headers,
  })

  if (!response.ok) {
    let message = `API ${response.status}: ${response.statusText}`
    let code: string | undefined
    try {
      const body = (await response.json()) as {
        error?: { message?: string; code?: string }
        message?: string | string[]
      }
      code = body.error?.code
      if (body.error?.message) message = body.error.message
      else if (Array.isArray(body.message)) message = body.message.join(', ')
      else if (typeof body.message === 'string') message = body.message
    } catch {
      /* ignore */
    }
    throw new ApiError(message, response.status, code)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

function toQuery(params: Record<string, string | number | boolean | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export function fetchProducts(filters: ProductFilters = {}) {
  return apiFetch<PaginatedProducts>(
    `/api/v1/products${toQuery({
      ...(filters as Record<string, string | number | boolean | undefined>),
      lang: filters.lang ?? currentLang(),
    })}`,
  )
}

export function fetchFacets(filters: Omit<ProductFilters, 'cursor' | 'limit'> = {}) {
  return apiFetch<CatalogFacets>(
    `/api/v1/products/facets${toQuery({
      ...(filters as Record<string, string | number | boolean | undefined>),
      lang: filters.lang ?? currentLang(),
    })}`,
  )
}

export function fetchProductBySlug(slug: string, lang?: AppLang) {
  return apiFetch<Product>(
    `/api/v1/products/${encodeURIComponent(slug)}${toQuery({
      lang: lang ?? currentLang(),
    })}`,
  )
}

export function searchProducts(
  q: string,
  opts?: { cursor?: string; limit?: number; lang?: AppLang },
) {
  return apiFetch<PaginatedProducts>(
    `/api/v1/products/search${toQuery({
      q: q.trim(),
      cursor: opts?.cursor,
      limit: opts?.limit ?? 12,
      lang: opts?.lang ?? currentLang(),
    })}`,
  )
}

export function fetchBrands(lang?: AppLang) {
  return apiFetch<Brand[]>(
    `/api/v1/brands${toQuery({ lang: lang ?? currentLang() })}`,
  )
}

export function fetchBrandBySlug(slug: string, lang?: AppLang) {
  return apiFetch<Brand>(
    `/api/v1/brands/${encodeURIComponent(slug)}${toQuery({
      lang: lang ?? currentLang(),
    })}`,
  )
}

export function fetchHealth() {
  return apiFetch<{ status: string }>('/health')
}

export function fetchCart(lang?: AppLang) {
  return apiFetch<CartResponse>(
    `/api/v1/cart${toQuery({ lang: lang ?? currentLang() })}`,
  )
}

export function addCartItemApi(
  payload: { productId: string; variantSku: string; quantite: number },
  lang?: AppLang,
) {
  return apiFetch<CartResponse>(
    `/api/v1/cart/items${toQuery({ lang: lang ?? currentLang() })}`,
    { method: 'POST', body: JSON.stringify(payload) },
  )
}

export function updateCartItemApi(itemId: string, quantite: number, lang?: AppLang) {
  return apiFetch<CartResponse>(
    `/api/v1/cart/items/${encodeURIComponent(itemId)}${toQuery({
      lang: lang ?? currentLang(),
    })}`,
    { method: 'PATCH', body: JSON.stringify({ quantite }) },
  )
}

export function removeCartItemApi(itemId: string, lang?: AppLang) {
  return apiFetch<CartResponse>(
    `/api/v1/cart/items/${encodeURIComponent(itemId)}${toQuery({
      lang: lang ?? currentLang(),
    })}`,
    { method: 'DELETE' },
  )
}

export function clearCartApi(lang?: AppLang) {
  return apiFetch<CartResponse>(
    `/api/v1/cart${toQuery({ lang: lang ?? currentLang() })}`,
    { method: 'DELETE' },
  )
}

export function createOrder(payload: CreateOrderPayload) {
  return apiFetch<Order>('/api/v1/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchOrder(numero: string, tel?: string) {
  return apiFetch<Order>(
    `/api/v1/orders/${encodeURIComponent(numero)}${toQuery({ telephone: tel })}`,
  )
}

export function quoteOrder(payload: QuotePayload) {
  return apiFetch<Quote>('/api/v1/orders/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function cancelMyOrder(numero: string, motif?: string) {
  return apiFetch<Order>(
    `/api/v1/orders/mine/${encodeURIComponent(numero)}/cancel`,
    { method: 'POST', body: JSON.stringify({ motif }) },
  )
}

export function cancelGuestOrder(numero: string, telephone: string, motif?: string) {
  return apiFetch<Order>(`/api/v1/orders/${encodeURIComponent(numero)}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ telephone, motif }),
  })
}

/* ----------------------------- Avis produits ---------------------------- */

export function fetchReviews(
  slug: string,
  cursor?: string,
  sort: ReviewSort = 'recent',
) {
  return apiFetch<ReviewsPage>(
    `/api/v1/products/${encodeURIComponent(slug)}/reviews${toQuery({ cursor, limit: 6, sort })}`,
  )
}

export function fetchMyReview(slug: string) {
  return apiFetch<MyReview>(
    `/api/v1/products/${encodeURIComponent(slug)}/reviews/mine`,
  )
}

export function saveReview(
  slug: string,
  body: { note: number; titre?: string; commentaire: string },
) {
  return apiFetch<ReviewsPage>(
    `/api/v1/products/${encodeURIComponent(slug)}/reviews`,
    { method: 'PUT', body: JSON.stringify(body) },
  )
}

export function deleteMyReview(slug: string) {
  return apiFetch<ReviewsPage>(
    `/api/v1/products/${encodeURIComponent(slug)}/reviews/mine`,
    { method: 'DELETE' },
  )
}

/* --------------------- Suggestions / alertes de stock ------------------- */

export function fetchRelated(slug: string, lang?: AppLang) {
  return apiFetch<RelatedProducts>(
    `/api/v1/products/${encodeURIComponent(slug)}/related${toQuery({
      lang: lang ?? currentLang(),
    })}`,
  )
}

export function fetchProductsByIds(ids: string[], lang?: AppLang) {
  return apiFetch<{ items: ProductCard[] }>(
    `/api/v1/products/by-ids${toQuery({
      ids: ids.join(','),
      lang: lang ?? currentLang(),
    })}`,
  )
}

export function subscribeStockAlert(
  slug: string,
  body: { variantSku: string; email: string; lang?: AppLang },
) {
  return apiFetch<{ ok: boolean; alreadyInStock: boolean }>(
    `/api/v1/products/${encodeURIComponent(slug)}/stock-alert`,
    { method: 'POST', body: JSON.stringify({ lang: currentLang(), ...body }) },
  )
}

export function fetchLoyalty() {
  return apiFetch<LoyaltySummary>('/api/v1/users/me/fidelite')
}

/** Paiement simulé (démo) : réservé au propriétaire (compte connecté ou téléphone de la commande). */
export function simulatePayment(numero: string, telephone?: string) {
  return apiFetch<Order>(
    `/api/v1/payments/simulate/${encodeURIComponent(numero)}${toQuery({ telephone })}`,
    { method: 'POST' },
  )
}

export function fetchMyOrders() {
  return apiFetch<Order[]>('/api/v1/orders/mine')
}

export function fetchMyOrder(numero: string) {
  return apiFetch<Order>(`/api/v1/orders/mine/${encodeURIComponent(numero)}`)
}

export function registerApi(payload: {
  email: string
  password: string
  nom: string
  telephone?: string
}) {
  return apiFetch<{ user: User }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function loginApi(payload: { email: string; password: string }) {
  return apiFetch<{ user: User }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function logoutApi() {
  return apiFetch<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' })
}

/** `user` vaut `null` quand personne n'est connecté (200 côté API). */
export function fetchMe() {
  return apiFetch<{ user: User | null }>('/api/v1/auth/me')
}

export function updateProfileApi(payload: {
  nom?: string
  telephone?: string
}) {
  return apiFetch<{ user: User }>('/api/v1/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function fetchFavorites(lang?: AppLang) {
  return apiFetch<ProductCard[]>(
    `/api/v1/users/me/favoris${toQuery({ lang: lang ?? currentLang() })}`,
  )
}

export function toggleFavoriteApi(productId: string) {
  return apiFetch<{ favoris: string[] }>(
    `/api/v1/users/me/favoris/${encodeURIComponent(productId)}`,
    { method: 'POST' },
  )
}

export function addAddressApi(payload: UserAddress) {
  return apiFetch<{ adresses: UserAddress[] }>('/api/v1/users/me/adresses', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAddressApi(
  index: number,
  payload: Partial<UserAddress>,
) {
  return apiFetch<{ adresses: UserAddress[] }>(
    `/api/v1/users/me/adresses/${index}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
  )
}

export function removeAddressApi(index: number) {
  return apiFetch<{ adresses: UserAddress[] }>(
    `/api/v1/users/me/adresses/${index}`,
    { method: 'DELETE' },
  )
}

export function forgotPasswordApi(email: string) {
  return apiFetch<{ ok: boolean; message?: string; devResetToken?: string }>(
    '/api/v1/auth/forgot-password',
    { method: 'POST', body: JSON.stringify({ email, lang: currentLang() }) },
  )
}

export function resetPasswordApi(payload: { token: string; password: string }) {
  return apiFetch<{ ok: boolean }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchAdminDashboard() {
  return apiFetch<AdminDashboard>('/api/v1/admin/dashboard')
}

export function fetchAdminOrders(statut?: string, limit = 500) {
  return apiFetch<Order[]>(
    `/api/v1/admin/orders${toQuery({ statut, limit })}`,
  )
}

export function updateAdminOrderStatus(
  numero: string,
  statut: string,
  note?: string,
  tracking?: { transporteur?: string; suiviNumero?: string },
) {
  return apiFetch<Order>(
    `/api/v1/admin/orders/${encodeURIComponent(numero)}/status`,
    { method: 'PATCH', body: JSON.stringify({ statut, note, ...tracking }) },
  )
}

export function fetchAdminProducts() {
  return apiFetch<AdminProduct[]>('/api/v1/admin/products')
}

export function createAdminProduct(body: CreateAdminProductPayload) {
  return apiFetch<AdminProduct>('/api/v1/admin/products', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function patchAdminProduct(
  id: string,
  body: Omit<Partial<CreateAdminProductPayload>, 'prixPromo'> & {
    actif?: boolean
    prixPromo?: number | null
    variantes?: ProductVariant[]
  },
) {
  return apiFetch<AdminProduct>(`/api/v1/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/** Réapprovisionnement atomique : `delta` (relatif) ou `stock` (absolu), sans réécrire le produit. */
export function adjustAdminVariantStock(
  productId: string,
  sku: string,
  body: { delta: number } | { stock: number },
) {
  return apiFetch<AdminProduct>(
    `/api/v1/admin/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(sku)}/stock`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
}

export function fetchAdminBrands() {
  return apiFetch<AdminBrand[]>('/api/v1/admin/brands')
}

export function fetchAdminCoupons() {
  return apiFetch<AdminCoupon[]>('/api/v1/admin/coupons')
}

export function createAdminCoupon(body: CreateAdminCouponPayload) {
  return apiFetch<AdminCoupon>('/api/v1/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateAdminCoupon(id: string, body: UpdateAdminCouponPayload) {
  return apiFetch<AdminCoupon>(`/api/v1/admin/coupons/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteAdminCoupon(id: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/coupons/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function deleteAdminProduct(id: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/products/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function fetchAdminAdvancedStats(days: number) {
  return apiFetch<AdminAdvancedStats>(
    `/api/v1/admin/dashboard/advanced${toQuery({ days })}`,
  )
}

export function fetchAdminStock(seuil?: number) {
  return apiFetch<StockOverview>(`/api/v1/admin/stock-alerts${toQuery({ seuil })}`)
}

export function fetchAdminUsers(params: { q?: string; role?: string } = {}) {
  return apiFetch<AdminUser[]>(`/api/v1/admin/users${toQuery(params)}`)
}

export function updateAdminUser(
  id: string,
  body: { role?: 'client' | 'admin'; actif?: boolean; ajustementPoints?: number },
) {
  return apiFetch<{ _id: string; role: string; actif: boolean; pointsFidelite: number }>(
    `/api/v1/admin/users/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
}

export function fetchAdminReviews() {
  return apiFetch<AdminReview[]>('/api/v1/admin/reviews')
}

export function setAdminReviewVisible(id: string, visible: boolean) {
  return apiFetch<{ _id: string; visible: boolean }>(
    `/api/v1/admin/reviews/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ visible }) },
  )
}

export function deleteAdminReview(id: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/reviews/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export function createAdminBrand(body: AdminBrandPayload) {
  return apiFetch<AdminBrand>('/api/v1/admin/brands', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateAdminBrand(id: string, body: Partial<AdminBrandPayload>) {
  return apiFetch<AdminBrand>(`/api/v1/admin/brands/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteAdminBrand(id: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/brands/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

/** Télécharge l'export CSV des commandes (cookie d'auth requis). */
export async function downloadAdminOrdersCsv(params: {
  statut?: string
  from?: string
  to?: string
}) {
  const response = await fetch(
    apiUrl(`/api/v1/admin/orders/export${toQuery(params)}`),
    { credentials: 'include' },
  )
  if (!response.ok) {
    throw new ApiError(`API ${response.status}`, response.status)
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `commandes-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
