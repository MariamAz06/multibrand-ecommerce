import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { Picture } from '../components/Picture'
import { BRAND_LOGO_WIDTHS } from '../lib/brand'
import { AdminAnalytics } from '../components/admin/AdminAnalytics'
import { AdminBrands } from '../components/admin/AdminBrands'
import { AdminCouponList } from '../components/admin/AdminCouponList'
import { AdminReviews } from '../components/admin/AdminReviews'
import { AdminStock } from '../components/admin/AdminStock'
import { AdminUsers } from '../components/admin/AdminUsers'
import { PageLoader } from '../components/PageLoader'
import { useLocalePath } from '../hooks/useLocalePath'
import {
  adjustAdminVariantStock,
  createAdminCoupon,
  createAdminProduct,
  deleteAdminProduct,
  downloadAdminOrdersCsv,
  fetchAdminBrands,
  fetchAdminCoupons,
  fetchAdminDashboard,
  fetchAdminOrders,
  fetchAdminProducts,
  patchAdminProduct,
  updateAdminOrderStatus,
} from '../lib/api'
import { adminErrorMessage } from '../lib/apiErrors'
import { formatDate, formatDateTime, formatPrice } from '../lib/format'
import {
  compressImageFile,
  ImageCompressFailure,
} from '../lib/imageCompress'
import { effectivePrice } from '../lib/price'
import { slugify, slugifyTyping, SLUG_PATTERN } from '../lib/slug'
import { useAuthStore } from '../store/authStore'
import type {
  AdminProduct,
  CreateAdminProductPayload,
  LocalizedText,
  Order,
  ProductVariant,
} from '../types'
import { GENRES, PRODUCT_TYPES } from '../types'

const STATUSES = [
  'en_attente',
  'confirmee',
  'expediee',
  'livree',
  'annulee',
] as const
const PAGE_SIZE = 8

type Tab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'stock'
  | 'coupons'
  | 'brands'
  | 'users'
  | 'reviews'

function localizedFr(value: LocalizedText | string | undefined): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  return value.fr || value.en || value.ar || ''
}

function emptyLocalized(fr = ''): LocalizedText {
  return { fr, en: fr, ar: fr }
}

const MAX_PRODUCT_IMAGES = 10
const MAX_STOCK = 100_000

function isPositiveInt(n: number): boolean {
  return Number.isInteger(n) && n >= 1
}

export default function AdminPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)
  const logout = useAuthStore((s) => s.logout)
  const qc = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [tab, setTab] = useState<Tab>('overview')
  const [orderFilter, setOrderFilter] = useState('')
  const [orderSearch, setOrderSearch] = useState('')
  const [orderSort, setOrderSort] = useState<'newest' | 'total'>('newest')
  const [orderPage, setOrderPage] = useState(1)
  const [productSearch, setProductSearch] = useState('')
  const [productSort, setProductSort] = useState<'updated' | 'name' | 'price'>(
    'updated',
  )
  const [productPage, setProductPage] = useState(1)
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [showProductForm, setShowProductForm] = useState(false)

  const [editId, setEditId] = useState<string | null>(null)
  const [editPrix, setEditPrix] = useState('')
  const [editPromo, setEditPromo] = useState('')
  const [editStockSku, setEditStockSku] = useState('')
  const [editStock, setEditStock] = useState('')

  const [prodTitre, setProdTitre] = useState('')
  const [prodSlug, setProdSlug] = useState('')
  // Tant que l'admin n'a pas touché au slug, il suit le titre ; ensuite on ne l'écrase plus
  const [prodSlugTouched, setProdSlugTouched] = useState(false)
  const [prodDesc, setProdDesc] = useState('')
  const [prodBrand, setProdBrand] = useState('')
  const [prodGenre, setProdGenre] = useState<(typeof GENRES)[number]>('femme')
  const [prodType, setProdType] =
    useState<(typeof PRODUCT_TYPES)[number]>('vetements')
  const [prodPrix, setProdPrix] = useState('129000')
  const [prodPromo, setProdPromo] = useState('')
  const [prodImageUrls, setProdImageUrls] = useState<string[]>([])
  const [prodTaille, setProdTaille] = useState('M')
  const [prodCouleur, setProdCouleur] = useState('Noir')
  const [prodStock, setProdStock] = useState('10')
  const [prodSku, setProdSku] = useState('')
  const [draggedImage, setDraggedImage] = useState<number | null>(null)
  const [dropActive, setDropActive] = useState(false)

  const [couponCode, setCouponCode] = useState('')
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent')
  const [couponValeur, setCouponValeur] = useState('10')
  const [couponMin, setCouponMin] = useState('0')
  const [couponMax, setCouponMax] = useState('0')

  const dash = useQuery({
    queryKey: ['admin-dash'],
    queryFn: fetchAdminDashboard,
    enabled: user?.role === 'admin',
  })
  // Toujours toutes les commandes : le filtre de statut est appliqué côté client,
  // sinon la vue d'ensemble (à expédier, dernières commandes) dépendrait du filtre de l'onglet Commandes
  const orders = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => fetchAdminOrders(),
    enabled: user?.role === 'admin',
  })
  const products = useQuery({
    queryKey: ['admin-products'],
    queryFn: fetchAdminProducts,
    enabled: user?.role === 'admin',
  })
  const brands = useQuery({
    queryKey: ['admin-brands'],
    queryFn: fetchAdminBrands,
    enabled: user?.role === 'admin',
  })
  const coupons = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: fetchAdminCoupons,
    enabled: user?.role === 'admin',
  })

  const selected = useMemo(
    () => orders.data?.find((o) => o.numero === selectedOrder) ?? null,
    [orders.data, selectedOrder],
  )

  const filteredOrders = useMemo(() => {
    const search = orderSearch.trim().toLocaleLowerCase()
    const list = (orders.data ?? []).filter(
      (order) =>
        (!orderFilter || order.statut === orderFilter) &&
        [order.numero, order.invite.nom, order.invite.telephone]
          .join(' ')
          .toLocaleLowerCase()
          .includes(search),
    )
    return list.sort((a, b) => {
      if (orderSort === 'total') return b.total - a.total
      return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
    })
  }, [orders.data, orderSearch, orderSort, orderFilter])

  const visibleOrders = filteredOrders.slice(
    (orderPage - 1) * PAGE_SIZE,
    orderPage * PAGE_SIZE,
  )
  const orderPageCount = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE))

  const filteredProducts = useMemo(() => {
    const search = productSearch.trim().toLocaleLowerCase()
    const list = (products.data ?? []).filter((product) =>
      [localizedFr(product.titre), product.brandSlug, localizedFr(product.brandNom)]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search),
    )
    return list.sort((a, b) => {
      if (productSort === 'price') return effectivePrice(a) - effectivePrice(b)
      if (productSort === 'name') {
        return localizedFr(a.titre).localeCompare(localizedFr(b.titre))
      }
      return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')
    })
  }, [products.data, productSearch, productSort])

  const visibleProducts = filteredProducts.slice(
    (productPage - 1) * PAGE_SIZE,
    productPage * PAGE_SIZE,
  )
  const productPageCount = Math.max(
    1,
    Math.ceil(filteredProducts.length / PAGE_SIZE),
  )

  const toShipCount = (orders.data ?? []).filter((order) =>
    ['en_attente', 'confirmee'].includes(order.statut),
  ).length
  const lowStockCount = (products.data ?? []).filter((product) =>
    (product.variantes ?? []).some(
      (variant) => variant.stock > 0 && variant.stock <= 3,
    ),
  ).length

  const statusMut = useMutation({
    mutationFn: ({
      numero,
      statut,
      note,
      tracking,
    }: {
      numero: string
      statut: string
      note?: string
      tracking?: { transporteur?: string; suiviNumero?: string }
    }) => updateAdminOrderStatus(numero, statut, note, tracking),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-orders'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      void qc.invalidateQueries({ queryKey: ['admin-advanced'] })
      void qc.invalidateQueries({ queryKey: ['admin-stock'] })
      setStatusNote('')
      setMsg(t('admin.statusUpdated'))
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const productMut = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string
      body: Parameters<typeof patchAdminProduct>[1]
    }) => patchAdminProduct(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-products'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      setMsg(t('admin.productUpdated'))
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  // Prix/promo via PATCH produit, stock via l'endpoint atomique (n'écrase pas les ventes concurrentes)
  const saveEditMut = useMutation({
    mutationFn: async (input: {
      id: string
      body: Parameters<typeof patchAdminProduct>[1]
      stock?: { sku: string; value: number }
    }) => {
      if (Object.keys(input.body).length > 0) {
        await patchAdminProduct(input.id, input.body)
      }
      if (input.stock) {
        await adjustAdminVariantStock(input.id, input.stock.sku, {
          stock: input.stock.value,
        })
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-products'] })
      void qc.invalidateQueries({ queryKey: ['admin-stock'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      setMsg(t('admin.productUpdated'))
      setEditId(null)
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const deleteProdMut = useMutation({
    mutationFn: (id: string) => deleteAdminProduct(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-products'] })
      void qc.invalidateQueries({ queryKey: ['admin-stock'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      setMsg(t('adminPlus.productDeleted'))
      setEditId(null)
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const [exporting, setExporting] = useState(false)
  const [exportFrom, setExportFrom] = useState('')
  const [exportTo, setExportTo] = useState('')
  const [trackingDraft, setTrackingDraft] = useState<{
    numero: string
    transporteur: string
    suiviNumero: string
  } | null>(null)
  const trackingValue =
    trackingDraft && trackingDraft.numero === selected?.numero
      ? trackingDraft
      : {
          numero: selected?.numero ?? '',
          transporteur: selected?.transporteur ?? '',
          suiviNumero: selected?.suiviNumero ?? '',
        }

  const onExportCsv = async () => {
    setExporting(true)
    setMsg(null)
    try {
      await downloadAdminOrdersCsv({
        statut: orderFilter || undefined,
        from: exportFrom || undefined,
        to: exportTo || undefined,
      })
    } catch (err) {
      setMsg(adminErrorMessage(err, t))
    } finally {
      setExporting(false)
    }
  }

  const createProdMut = useMutation({
    mutationFn: (body: CreateAdminProductPayload) => createAdminProduct(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-products'] })
      void qc.invalidateQueries({ queryKey: ['admin-stock'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      setMsg(t('admin.productCreated'))
      setProdTitre('')
      setProdSlug('')
      setProdSlugTouched(false)
      setProdDesc('')
      setProdPromo('')
      setProdSku('')
      setProdImageUrls([])
      setShowProductForm(false)
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const createCouponMut = useMutation({
    mutationFn: createAdminCoupon,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin-coupons'] })
      setMsg(t('admin.couponCreated'))
      setCouponCode('')
      setCouponValeur('10')
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  if (!hydrated) return <PageLoader />
  if (!user) return <Navigate to={lp('/connexion')} replace />
  if (user.role !== 'admin') return <Navigate to={lp('/compte')} replace />

  const tabs: { id: Tab; label: string; icon: IconName }[] = [
    { id: 'overview', label: t('admin.tabOverview'), icon: 'spark' },
    { id: 'orders', label: t('admin.tabOrders'), icon: 'truck' },
    { id: 'products', label: t('admin.tabProducts'), icon: 'package' },
    { id: 'stock', label: t('adminPlus.tabStock'), icon: 'refresh' },
    { id: 'coupons', label: t('admin.tabCoupons'), icon: 'tag' },
    { id: 'brands', label: t('adminPlus.tabBrands'), icon: 'shield' },
    { id: 'users', label: t('adminPlus.tabUsers'), icon: 'user' },
    { id: 'reviews', label: t('adminPlus.tabReviews'), icon: 'star' },
  ]

  const pageTitle = tabs.find((item) => item.id === tab)?.label ?? ''

  const onCreateProduct = (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    const titre = prodTitre.trim()
    const slug = slugify(prodSlug || titre)
    const brandId = prodBrand
    if (!titre || !slug || !brandId || prodImageUrls.length === 0) {
      setMsg(t('admin.formIncomplete'))
      return
    }
    if (!SLUG_PATTERN.test(slug) || slug.length < 2) {
      setMsg(t('admin.slugInvalid'))
      return
    }
    const prix = Number(prodPrix)
    if (!isPositiveInt(prix)) {
      setMsg(t('admin.formPriceInvalid'))
      return
    }
    const promo = prodPromo.trim() === '' ? undefined : Number(prodPromo)
    if (promo !== undefined && (!isPositiveInt(promo) || promo >= prix)) {
      setMsg(t('admin.formPromoInvalid'))
      return
    }
    const stock = Number(prodStock || 0)
    if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
      setMsg(t('admin.formStockInvalid'))
      return
    }
    const taille = prodTaille.trim() || 'U'
    const couleur = prodCouleur.trim() || 'Unique'
    const sku = (
      prodSku.trim() || `${slugify(titre)}-${slugify(taille)}-${slugify(couleur)}`
    )
      .toUpperCase()
      .slice(0, 60)
    const variantes: ProductVariant[] = [{ taille, couleur, stock, sku }]
    createProdMut.mutate({
      titre: emptyLocalized(titre),
      slug,
      description: emptyLocalized(prodDesc.trim() || titre),
      brandId,
      genre: prodGenre,
      type: prodType,
      prix,
      prixPromo: promo,
      images: prodImageUrls,
      variantes,
      actif: true,
    })
  }

  const reorderProductImage = (from: number, to: number) => {
    if (from === to) return
    const urls = [...prodImageUrls]
    const [image] = urls.splice(from, 1)
    if (!image) return
    urls.splice(to, 0, image)
    setProdImageUrls(urls)
  }

  const readFiles = async (files: FileList | File[]) => {
    setMsg(null)
    // Sélection locale (la valeur d'état n'est pas à jour pendant la boucle async)
    let count = prodImageUrls.length
    for (const file of Array.from(files)) {
      if (count >= MAX_PRODUCT_IMAGES) {
        setMsg(t('admin.imageTooMany'))
        break
      }
      try {
        const dataUrl = await compressImageFile(file)
        count += 1
        setProdImageUrls((prev) =>
          prev.length >= MAX_PRODUCT_IMAGES || prev.includes(dataUrl)
            ? prev
            : [...prev, dataUrl],
        )
      } catch (err) {
        const reason = err instanceof ImageCompressFailure ? err.reason : 'decode'
        setMsg(
          t(
            reason === 'type'
              ? 'admin.imageTypeInvalid'
              : reason === 'size' || reason === 'tooLarge'
                ? 'admin.imageTooBig'
                : 'admin.imageDecode',
          ),
        )
      }
    }
  }

  const onDropImages = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDropActive(false)
    if (event.dataTransfer.files?.length) {
      void readFiles(event.dataTransfer.files)
      return
    }
    const droppedUrl = (
      event.dataTransfer.getData('text/uri-list') ||
      event.dataTransfer.getData('text/plain')
    )
      .split(/\r?\n/)
      .find((value) => /^https?:\/\//i.test(value.trim()))
      ?.trim()
    if (droppedUrl && !prodImageUrls.includes(droppedUrl)) {
      if (prodImageUrls.length >= MAX_PRODUCT_IMAGES) {
        setMsg(t('admin.imageTooMany'))
        return
      }
      setProdImageUrls((prev) => [...prev, droppedUrl])
    }
  }

  const onSaveEdit = (product: AdminProduct) => {
    setMsg(null)
    const body: { prix?: number; prixPromo?: number | null } = {}

    const prix = editPrix === '' ? product.prix : Number(editPrix)
    if (!isPositiveInt(prix)) {
      setMsg(t('admin.formPriceInvalid'))
      return
    }
    if (prix !== product.prix) body.prix = prix

    const promo = editPromo.trim() === '' ? null : Number(editPromo)
    if (promo !== null && (!isPositiveInt(promo) || promo >= prix)) {
      setMsg(t('admin.formPromoInvalid'))
      return
    }
    const currentPromo = product.prixPromo && product.prixPromo > 0 ? product.prixPromo : null
    if (promo !== currentPromo) body.prixPromo = promo

    let stock: { sku: string; value: number } | undefined
    if (editStockSku && editStock !== '') {
      const value = Number(editStock)
      if (!Number.isInteger(value) || value < 0 || value > MAX_STOCK) {
        setMsg(t('admin.formStockInvalid'))
        return
      }
      const current = product.variantes?.find((v) => v.sku === editStockSku)
      if (current && current.stock !== value) stock = { sku: editStockSku, value }
    }

    if (Object.keys(body).length === 0 && !stock) {
      setEditId(null)
      return
    }
    saveEditMut.mutate({ id: product._id, body, stock })
  }

  const changeStatus = (
    order: Order,
    statut: string,
    extra: { note?: string; tracking?: { transporteur?: string; suiviNumero?: string } } = {},
  ) => {
    if (statut === order.statut) return
    if (
      statut === 'annulee' &&
      !window.confirm(t('admin.cancelOrderConfirm', { numero: order.numero }))
    ) {
      return
    }
    setMsg(null)
    statusMut.mutate({ numero: order.numero, statut, ...extra })
  }

  const onCreateCoupon = (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    const valeur = Number(couponValeur)
    const minSousTotal = Number(couponMin || 0)
    const maxUses = Number(couponMax || 0)
    const valid =
      isPositiveInt(valeur) &&
      (couponType !== 'percent' || valeur <= 100) &&
      Number.isInteger(minSousTotal) &&
      minSousTotal >= 0 &&
      Number.isInteger(maxUses) &&
      maxUses >= 0
    if (!valid) {
      setMsg(t('adminPlus.couponInvalid'))
      return
    }
    createCouponMut.mutate({
      code: couponCode.trim().toUpperCase(),
      type: couponType,
      valeur,
      minSousTotal,
      maxUses,
      actif: true,
    })
  }

  const brandName =
    brands.data?.find((b) => b._id === prodBrand)?.nom != null
      ? localizedFr(
          brands.data.find((b) => b._id === prodBrand)!
            .nom as unknown as LocalizedText | string,
        )
      : '—'

  return (
    <div className="admin-workspace animate-fade">
      <aside className="admin-sidebar">
        <Link to={lp('/')} className="admin-sidebar-logo">
          <Picture src="/brand/logo-light.png" widths={BRAND_LOGO_WIDTHS} sizes="8.5rem" alt={t('brand')} width={865} height={887} />
        </Link>
        <nav className="admin-sidebar-nav" aria-label={t('admin.title')}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-sidebar-link${tab === item.id ? ' is-active' : ''}`}
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => {
                setTab(item.id)
                setMsg(null)
                setShowProductForm(false)
              }}
            >
              <Icon name={item.icon} size={14} />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">
          <Link to={lp('/')} className="admin-back-link">
            {t('admin.backToSite')}
          </Link>
          <button
            type="button"
            className="admin-back-link admin-logout"
            onClick={() => void logout()}
          >
            {t('auth.logout')}
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-content">
          <header className="admin-page-head">
            <h1>{pageTitle}</h1>
          </header>

          {msg ? (
            <p className="admin-toast" role="status">
              {msg}
            </p>
          ) : null}

          {tab === 'overview' && (
            <>
              <div className="admin-stats">
                <div>
                  <p className="eyebrow">{t('admin.sales')}</p>
                  <p className="font-display mt-2 text-3xl font-bold">
                    {dash.data ? formatPrice(dash.data.chiffreAffaires) : '—'}
                  </p>
                </div>
                <div>
                  <p className="eyebrow">{t('admin.orders')}</p>
                  <p className="font-display mt-2 text-3xl font-bold">
                    {dash.data?.commandes ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="eyebrow">{t('admin.toShip')}</p>
                  <p className="font-display mt-2 text-3xl font-bold">
                    {orders.data ? toShipCount : '—'}
                  </p>
                </div>
                <div>
                  <p className="eyebrow">{t('admin.lowStock')}</p>
                  <p className="font-display mt-2 text-3xl font-bold">
                    {products.data ? lowStockCount : '—'}
                  </p>
                </div>
              </div>

              {lowStockCount > 0 ? (
                <button
                  type="button"
                  className="admin-alert-banner"
                  onClick={() => setTab('stock')}
                >
                  ⚠ {t('adminPlus.lowStockAlert', { n: lowStockCount })}
                </button>
              ) : null}

              <AdminAnalytics />

              <div className="section-rule">
                <h2>{t('admin.recentOrders')}</h2>
              </div>
              <ul className="admin-list">
                {orders.data?.slice(0, 8).map((o) => (
                  <li key={o._id}>
                    <div>
                      <p className="font-display font-bold">{o.numero}</p>
                      <p className="text-soft">
                        {o.invite.nom} · {formatPrice(o.total)} ·{' '}
                        {t(`order.status_${o.statut}`, {
                          defaultValue: o.statut,
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-outline admin-detail-btn"
                      onClick={() => {
                        setTab('orders')
                        setSelectedOrder(o.numero)
                      }}
                    >
                      {t('admin.viewOrder')}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          {tab === 'orders' && (
            <div className="admin-orders-layout mt-2">
              <div className="admin-table-panel">
                <div className="admin-table-toolbar">
                  <label className="admin-search">
                    <Icon name="search" size={16} />
                    <span className="sr-only">{t('admin.searchOrders')}</span>
                    <input
                      type="search"
                      placeholder={t('admin.searchOrders')}
                      value={orderSearch}
                      onChange={(e) => {
                        setOrderSearch(e.target.value)
                        setOrderPage(1)
                      }}
                    />
                  </label>
                  <select
                    className="admin-toolbar-select"
                    aria-label={t('admin.filterStatus')}
                    value={orderFilter}
                    onChange={(e) => {
                      setOrderFilter(e.target.value)
                      setOrderPage(1)
                    }}
                  >
                    <option value="">{t('admin.allStatuses')}</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(`order.status_${s}`, { defaultValue: s })}
                      </option>
                    ))}
                  </select>
                  <select
                    className="admin-toolbar-select"
                    aria-label={t('admin.sortOrders')}
                    value={orderSort}
                    onChange={(e) =>
                      setOrderSort(e.target.value as typeof orderSort)
                    }
                  >
                    <option value="newest">{t('admin.newest')}</option>
                    <option value="total">{t('admin.sortPrice')}</option>
                  </select>
                </div>
                <div className="admin-table-toolbar admin-export-bar">
                  <label className="admin-date-field">
                    <span>{t('adminPlus.dateFrom')}</span>
                    <input
                      type="date"
                      value={exportFrom}
                      max={exportTo || undefined}
                      onChange={(e) => setExportFrom(e.target.value)}
                    />
                  </label>
                  <label className="admin-date-field">
                    <span>{t('adminPlus.dateTo')}</span>
                    <input
                      type="date"
                      value={exportTo}
                      min={exportFrom || undefined}
                      onChange={(e) => setExportTo(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={exporting}
                    onClick={() => void onExportCsv()}
                  >
                    {exporting ? t('adminPlus.exporting') : t('adminPlus.exportCsv')}
                  </button>
                </div>
                <div className="admin-table-scroll">
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        <th>{t('order.number')}</th>
                        <th>{t('checkout.name')}</th>
                        <th>{t('admin.payment')}</th>
                        <th>{t('admin.changeStatus')}</th>
                        <th>{t('cart.total')}</th>
                        <th>
                          <span className="sr-only">{t('admin.actions')}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleOrders.map((o: Order) => (
                        <tr
                          key={o._id}
                          className={
                            selectedOrder === o.numero ? 'is-selected' : ''
                          }
                        >
                          <td>
                            <button
                              type="button"
                              className="admin-table-primary"
                              onClick={() => setSelectedOrder(o.numero)}
                            >
                              {o.numero}
                            </button>
                            <span className="admin-table-secondary">
                              {o.createdAt
                                ? formatDate(o.createdAt)
                                : '—'}
                            </span>
                          </td>
                          <td>{o.invite.nom}</td>
                          <td>
                            {o.paiement === 'online'
                              ? t('checkout.online')
                              : t('admin.paymentCod')}
                          </td>
                          <td>
                            <span
                              className={`order-status-badge is-${o.statut}`}
                            >
                              {t(`order.status_${o.statut}`, {
                                defaultValue: o.statut,
                              })}
                            </span>
                          </td>
                          <td>{formatPrice(o.total)}</td>
                          <td>
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="btn-outline admin-detail-btn"
                                onClick={() => setSelectedOrder(o.numero)}
                              >
                                {t('admin.viewOrder')}
                              </button>
                              <details className="admin-actions-menu">
                                <summary aria-label={t('admin.actions')}>
                                  ...
                                </summary>
                                <div className="admin-actions-popover">
                                  <select
                                    aria-label={t('admin.changeStatus')}
                                    value={o.statut}
                                    onChange={(e) =>
                                      changeStatus(o, e.target.value)
                                    }
                                  >
                                    {STATUSES.map((status) => (
                                      <option key={status} value={status}>
                                        {t(`order.status_${status}`, {
                                          defaultValue: status,
                                        })}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedOrder(o.numero)
                                      window.setTimeout(
                                        () => window.print(),
                                        150,
                                      )
                                    }}
                                  >
                                    {t('admin.printDeliveryNote')}
                                  </button>
                                </div>
                              </details>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleOrders.length === 0 && (
                        <tr>
                          <td colSpan={6}>{t('account.noOrders')}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="admin-pagination">
                  <span>
                    {t('admin.page', {
                      current: orderPage,
                      total: orderPageCount,
                    })}
                  </span>
                  <div className="admin-pagination-btns">
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={orderPage <= 1}
                      onClick={() => setOrderPage((page) => page - 1)}
                    >
                      {t('admin.previous')}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={orderPage >= orderPageCount}
                      onClick={() => setOrderPage((page) => page + 1)}
                    >
                      {t('admin.next')}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                {!selected && (
                  <p className="text-soft">{t('admin.selectOrder')}</p>
                )}
                {selected && (
                  <div className="order-track">
                    <h2 className="font-display text-xl font-bold">
                      {selected.numero}
                    </h2>
                    <p className="mt-2 text-sm text-soft">
                      {selected.invite.nom} · {selected.invite.telephone}
                    </p>
                    <p className="text-sm text-soft">
                      {selected.invite.adresse}, {selected.invite.gouvernorat}
                    </p>
                    <p className="mt-2 text-sm">
                      {selected.paiement === 'online'
                        ? t('checkout.online')
                        : t('admin.paymentCod')}{' '}
                      · {formatPrice(selected.total)}
                    </p>

                    <ol className="order-timeline mt-6">
                      {(selected.historiqueStatuts ?? []).map((ev, i) => (
                        <li key={`${ev.statut}-${i}`}>
                          <span className="order-timeline-dot" />
                          <div>
                            <p className="font-semibold">
                              {t(`order.status_${ev.statut}`, {
                                defaultValue: ev.statut,
                              })}
                            </p>
                            <p className="text-xs text-soft">
                              {ev.at ? formatDateTime(ev.at) : ''}
                              {ev.note ? ` — ${ev.note}` : ''}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>

                    <ul className="mt-6 divide-y divide-[var(--color-line)] text-sm">
                      {selected.items.map((item, idx) => (
                        <li
                          key={`${item.variantSku}-${idx}`}
                          className="flex justify-between gap-3 py-2"
                        >
                          <span>
                            {item.titre}
                            <span className="block text-soft">
                              {item.taille} · {item.couleur} ×{item.quantite}
                            </span>
                          </span>
                          <span className="font-semibold">
                            {formatPrice(item.prix * item.quantite)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 grid gap-3">
                      <label className="field">
                        <span>{t('admin.changeStatus')}</span>
                        <select
                          className="field-select w-full"
                          value={selected.statut}
                          onChange={(e) =>
                            changeStatus(selected, e.target.value, {
                              note: statusNote.trim() || undefined,
                              tracking: {
                                transporteur: trackingValue.transporteur.trim() || undefined,
                                suiviNumero: trackingValue.suiviNumero.trim() || undefined,
                              },
                            })
                          }
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {t(`order.status_${s}`, { defaultValue: s })}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        <span>{t('admin.statusNote')}</span>
                        <input
                          value={statusNote}
                          onChange={(e) => setStatusNote(e.target.value)}
                          placeholder={t('admin.statusNotePlaceholder')}
                        />
                      </label>
                      <label className="field">
                        <span>{t('adminPlus.carrier')}</span>
                        <input
                          value={trackingValue.transporteur}
                          onChange={(e) =>
                            setTrackingDraft({
                              ...trackingValue,
                              numero: selected.numero,
                              transporteur: e.target.value,
                            })
                          }
                          placeholder={t('adminPlus.carrierPlaceholder')}
                        />
                      </label>
                      <label className="field">
                        <span>{t('adminPlus.trackingNo')}</span>
                        <input
                          value={trackingValue.suiviNumero}
                          onChange={(e) =>
                            setTrackingDraft({
                              ...trackingValue,
                              numero: selected.numero,
                              suiviNumero: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="admin-products-layout">
              <div className="admin-products-panel">
                <div className="admin-table-toolbar">
                  <label className="admin-search">
                    <Icon name="search" size={16} />
                    <span className="sr-only">{t('admin.searchProducts')}</span>
                    <input
                      type="search"
                      placeholder={t('admin.searchProducts')}
                      value={productSearch}
                      onChange={(e) => {
                        setProductSearch(e.target.value)
                        setProductPage(1)
                      }}
                    />
                  </label>
                  <select
                    className="admin-toolbar-select"
                    aria-label={t('admin.sortProducts')}
                    value={productSort}
                    onChange={(e) =>
                      setProductSort(e.target.value as typeof productSort)
                    }
                  >
                    <option value="updated">{t('admin.newest')}</option>
                    <option value="name">{t('admin.sortName')}</option>
                    <option value="price">{t('admin.sortPrice')}</option>
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setShowProductForm(true)}
                  >
                    {t('admin.createProduct')}
                  </button>
                </div>
                <div className="admin-table-scroll">
                  <table className="admin-data-table admin-products-table">
                    <thead>
                      <tr>
                        <th>{t('admin.productTitle')}</th>
                        <th>{t('admin.brand')}</th>
                        <th>{t('admin.price')}</th>
                        <th>{t('admin.stock')}</th>
                        <th>{t('admin.active')}</th>
                        <th>
                          <span className="sr-only">{t('admin.actions')}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleProducts.map((p) => {
                        const title = localizedFr(p.titre) || p.slug
                        const stock = (p.variantes ?? []).reduce(
                          (total, variant) => total + variant.stock,
                          0,
                        )
                        const editing = editId === p._id
                        return (
                          <tr
                            key={p._id}
                            className={editing ? 'is-selected' : ''}
                          >
                            <td>
                              <div className="admin-product-name-cell">
                                {p.images?.[0] ? (
                                  <img
                                    src={p.images[0]}
                                    alt=""
                                    loading="lazy"
                                    className="admin-product-thumb"
                                  />
                                ) : (
                                  <span
                                    className="admin-product-thumbnail-placeholder"
                                    aria-hidden="true"
                                  >
                                    PL
                                  </span>
                                )}
                                <span className="admin-product-title-block">
                                  <strong>{title}</strong>
                                </span>
                              </div>
                            </td>
                            <td>
                              {localizedFr(
                                p.brandNom as unknown as LocalizedText | string,
                              ) || p.brandSlug}
                            </td>
                            <td>{formatPrice(effectivePrice(p))}</td>
                            <td>{stock}</td>
                            <td>
                              <span
                                className={`admin-status-badge ${p.actif ? 'is-active' : 'is-inactive'}`}
                              >
                                {p.actif
                                  ? t('admin.active')
                                  : t('admin.inactive')}
                              </span>
                            </td>
                            <td>
                              <details className="admin-actions-menu">
                                <summary aria-label={t('admin.actions')}>
                                  ...
                                </summary>
                                <div className="admin-actions-popover">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      productMut.mutate({
                                        id: p._id,
                                        body: { actif: !p.actif },
                                      })
                                    }
                                  >
                                    {p.actif
                                      ? t('admin.deactivate')
                                      : t('admin.activate')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditId(editing ? null : p._id)
                                      setEditPrix(String(p.prix))
                                      setEditPromo(
                                        p.prixPromo != null
                                          ? String(p.prixPromo)
                                          : '',
                                      )
                                      setEditStockSku(
                                        p.variantes?.[0]?.sku ?? '',
                                      )
                                      setEditStock(
                                        String(p.variantes?.[0]?.stock ?? 0),
                                      )
                                    }}
                                  >
                                    {editing
                                      ? t('admin.cancel')
                                      : t('admin.edit')}
                                  </button>
                                </div>
                              </details>
                            </td>
                          </tr>
                        )
                      })}
                      {visibleProducts.length === 0 && (
                        <tr>
                          <td colSpan={6}>{t('category.empty')}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {editId &&
                products.data?.find((product) => product._id === editId) ? (
                  (() => {
                    const product = products.data.find(
                      (item) => item._id === editId,
                    )!
                    return (
                      <div className="admin-product-edit">
                        <label className="field">
                          <span>{t('admin.price')}</span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={editPrix}
                            onChange={(e) => setEditPrix(e.target.value)}
                          />
                        </label>
                        <label className="field">
                          <span>{t('admin.promoPrice')}</span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={editPromo}
                            onChange={(e) => setEditPromo(e.target.value)}
                            placeholder="—"
                          />
                        </label>
                        <label className="field">
                          <span>{t('admin.sku')}</span>
                          <select
                            className="field-select"
                            value={editStockSku}
                            onChange={(e) => {
                              setEditStockSku(e.target.value)
                              setEditStock(
                                String(
                                  product.variantes?.find(
                                    (variant) => variant.sku === e.target.value,
                                  )?.stock ?? 0,
                                ),
                              )
                            }}
                          >
                            {(product.variantes ?? []).map((variant) => (
                              <option key={variant.sku} value={variant.sku}>
                                {variant.sku} ({variant.taille}/
                                {variant.couleur})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="field">
                          <span>{t('admin.stock')}</span>
                          <input
                            type="number"
                            min={0}
                            value={editStock}
                            onChange={(e) => setEditStock(e.target.value)}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={saveEditMut.isPending}
                          onClick={() => onSaveEdit(product)}
                        >
                          {t('account.save')}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost admin-danger"
                          disabled={deleteProdMut.isPending}
                          onClick={() => {
                            if (window.confirm(t('adminPlus.deleteConfirm'))) {
                              deleteProdMut.mutate(product._id)
                            }
                          }}
                        >
                          {t('adminPlus.productDelete')}
                        </button>
                      </div>
                    )
                  })()
                ) : null}
                <div className="admin-pagination">
                  <span>
                    {t('admin.page', {
                      current: productPage,
                      total: productPageCount,
                    })}
                  </span>
                  <div className="admin-pagination-btns">
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={productPage <= 1}
                      onClick={() => setProductPage((page) => page - 1)}
                    >
                      {t('admin.previous')}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={productPage >= productPageCount}
                      onClick={() => setProductPage((page) => page + 1)}
                    >
                      {t('admin.next')}
                    </button>
                  </div>
                </div>
              </div>

              {showProductForm ? (
                <aside className="admin-product-form-panel">
                  <div className="admin-product-form-head">
                    <h2>{t('admin.createProduct')}</h2>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setShowProductForm(false)}
                    >
                      {t('admin.cancel')}
                    </button>
                  </div>
                  <form
                    className="admin-product-form"
                    onSubmit={onCreateProduct}
                  >
                    <div className="admin-product-form-cols">
                      <div className="admin-product-form-col">
                        <label className="field">
                          <span>{t('admin.productTitle')}</span>
                          <input
                            required
                            value={prodTitre}
                            onChange={(e) => {
                              setProdTitre(e.target.value)
                              if (!prodSlugTouched) {
                                setProdSlug(slugify(e.target.value))
                              }
                            }}
                          />
                        </label>
                        <label className="field">
                          <span>{t('admin.slug')}</span>
                          <input
                            required
                            value={prodSlug}
                            maxLength={120}
                            onChange={(e) => {
                              setProdSlugTouched(e.target.value !== '')
                              setProdSlug(slugifyTyping(e.target.value))
                            }}
                          />
                        </label>
                        <label className="field">
                          <span>{t('admin.productDesc')}</span>
                          <textarea
                            rows={3}
                            value={prodDesc}
                            onChange={(e) => setProdDesc(e.target.value)}
                          />
                        </label>
                        <label className="field">
                          <span>{t('admin.brand')}</span>
                          <select
                            className="field-select w-full"
                            required
                            value={prodBrand}
                            onChange={(e) => setProdBrand(e.target.value)}
                          >
                            <option value="">{t('admin.chooseBrand')}</option>
                            {brands.data?.map((b) => (
                              <option key={b._id} value={b._id}>
                                {localizedFr(
                                  b.nom as unknown as LocalizedText | string,
                                )}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="field">
                            <span>{t('admin.genre')}</span>
                            <select
                              className="field-select w-full"
                              value={prodGenre}
                              onChange={(e) =>
                                setProdGenre(
                                  e.target.value as (typeof GENRES)[number],
                                )
                              }
                            >
                              {GENRES.map((g) => (
                                <option key={g} value={g}>
                                  {t(`genres.${g}`)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field">
                            <span>{t('admin.type')}</span>
                            <select
                              className="field-select w-full"
                              value={prodType}
                              onChange={(e) =>
                                setProdType(
                                  e.target
                                    .value as (typeof PRODUCT_TYPES)[number],
                                )
                              }
                            >
                              {PRODUCT_TYPES.map((ty) => (
                                <option key={ty} value={ty}>
                                  {t(`types.${ty}`)}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="field">
                            <span>{t('admin.price')}</span>
                            <input
                              required
                              type="number"
                              min={1}
                              step={1}
                              value={prodPrix}
                              onChange={(e) => setProdPrix(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>{t('admin.promoPrice')}</span>
                            <input
                              type="number"
                              min={1}
                              step={1}
                              value={prodPromo}
                              onChange={(e) => setProdPromo(e.target.value)}
                            />
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <label className="field">
                            <span>{t('admin.size')}</span>
                            <input
                              value={prodTaille}
                              onChange={(e) => setProdTaille(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>{t('admin.color')}</span>
                            <input
                              value={prodCouleur}
                              onChange={(e) => setProdCouleur(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>{t('admin.stock')}</span>
                            <input
                              type="number"
                              min={0}
                              max={MAX_STOCK}
                              step={1}
                              value={prodStock}
                              onChange={(e) => setProdStock(e.target.value)}
                            />
                          </label>
                          <label className="field">
                            <span>{t('admin.sku')}</span>
                            <input
                              value={prodSku}
                              onChange={(e) => setProdSku(e.target.value)}
                              placeholder={t('admin.auto')}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="admin-product-form-col">
                        <div
                          className={`admin-image-drop${dropActive ? ' is-active' : ''}`}
                          onDragOver={(e) => {
                            e.preventDefault()
                            setDropActive(true)
                          }}
                          onDragLeave={() => setDropActive(false)}
                          onDrop={onDropImages}
                          onClick={() => fileInputRef.current?.click()}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              fileInputRef.current?.click()
                            }
                          }}
                        >
                          <Icon name="plus" size={18} />
                          <p>{t('admin.imageDropHint')}</p>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="sr-only"
                            onChange={(e) => {
                              if (e.target.files) void readFiles(e.target.files)
                              e.target.value = ''
                            }}
                          />
                        </div>
                        {prodImageUrls.length > 0 ? (
                          <ul className="admin-image-thumbs">
                            {prodImageUrls.map((src, index) => (
                              <li
                                key={`${src.slice(0, 32)}-${index}`}
                                draggable
                                onDragStart={() => setDraggedImage(index)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                  e.preventDefault()
                                  if (draggedImage != null) {
                                    reorderProductImage(draggedImage, index)
                                    setDraggedImage(null)
                                  }
                                }}
                              >
                                <img src={src} alt="" />
                                <button
                                  type="button"
                                  aria-label={t('cart.remove')}
                                  onClick={() =>
                                    setProdImageUrls((prev) =>
                                      prev.filter((_, i) => i !== index),
                                    )
                                  }
                                >
                                  <Icon name="close" size={12} />
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        <div className="admin-card-preview">
                          <p className="eyebrow">{t('admin.preview')}</p>
                          <article className="admin-card-preview-card">
                            <div className="admin-card-preview-media">
                              {prodImageUrls[0] ? (
                                <img src={prodImageUrls[0]} alt="" />
                              ) : (
                                <span>PL</span>
                              )}
                            </div>
                            <p className="admin-card-preview-brand">
                              {brandName}
                            </p>
                            <p className="admin-card-preview-title">
                              {prodTitre || t('admin.productTitle')}
                            </p>
                            <p className="admin-card-preview-price">
                              {formatPrice(
                                Number(prodPromo || prodPrix) || 0,
                              )}
                            </p>
                          </article>
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="btn-primary"
                      disabled={createProdMut.isPending}
                    >
                      {t('admin.createProduct')}
                    </button>
                  </form>
                </aside>
              ) : null}
            </div>
          )}

          {tab === 'coupons' && (
            <div className="account-grid mt-2">
              <form className="auth-form surface p-6" onSubmit={onCreateCoupon}>
                <h2 className="eyebrow !text-[var(--color-ink)]">
                  {t('admin.createCoupon')}
                </h2>
                <label className="field">
                  <span>{t('admin.couponCode')}</span>
                  <input
                    required
                    minLength={3}
                    value={couponCode}
                    onChange={(e) =>
                      setCouponCode(e.target.value.toUpperCase())
                    }
                  />
                </label>
                <label className="field">
                  <span>{t('admin.couponType')}</span>
                  <select
                    className="field-select w-full"
                    value={couponType}
                    onChange={(e) =>
                      setCouponType(e.target.value as 'percent' | 'fixed')
                    }
                  >
                    <option value="percent">{t('admin.percent')}</option>
                    <option value="fixed">{t('admin.fixed')}</option>
                  </select>
                </label>
                <label className="field">
                  <span>{t('admin.couponValue')}</span>
                  <input
                    required
                    type="number"
                    min={1}
                    max={couponType === 'percent' ? 100 : undefined}
                    step={1}
                    value={couponValeur}
                    onChange={(e) => setCouponValeur(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{t('admin.couponMin')}</span>
                  <input
                    type="number"
                    min={0}
                    value={couponMin}
                    onChange={(e) => setCouponMin(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>{t('admin.couponMaxUses')}</span>
                  <input
                    type="number"
                    min={0}
                    value={couponMax}
                    onChange={(e) => setCouponMax(e.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={createCouponMut.isPending}
                >
                  {t('admin.createCoupon')}
                </button>
              </form>

              <div>
                <h2 className="eyebrow !text-[var(--color-ink)]">
                  {t('admin.coupons')}
                </h2>
                <AdminCouponList coupons={coupons.data ?? []} />
              </div>
            </div>
          )}

          {tab === 'stock' && <AdminStock />}
          {tab === 'brands' && <AdminBrands />}
          {tab === 'users' && <AdminUsers />}
          {tab === 'reviews' && <AdminReviews />}
        </div>
      </main>
    </div>
  )
}
