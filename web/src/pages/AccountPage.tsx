import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { colorLabel } from '../lib/catalogLabels'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { LoyaltyPanel } from '../components/LoyaltyPanel'
import { OrderTracking } from '../components/OrderTracking'
import { PageLoader } from '../components/PageLoader'
import { useLocalePath } from '../hooks/useLocalePath'
import {
  addAddressApi,
  fetchMe,
  fetchMyOrder,
  fetchMyOrders,
  removeAddressApi,
  updateAddressApi,
} from '../lib/api'
import { formatDate, formatPrice } from '../lib/format'
import { apiErrorMessage } from '../lib/apiErrors'
import { GOVERNORATES } from '../lib/governorates'
import { useAuthStore } from '../store/authStore'

type Tab = 'profil' | 'adresses' | 'commandes' | 'fidelite'

export default function AccountPage() {
  const { t } = useTranslation()
  const lp = useLocalePath()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)
  const setUser = useAuthStore((s) => s.setUser)
  const updateProfile = useAuthStore((s) => s.updateProfile)
  const logout = useAuthStore((s) => s.logout)

  const tabParam = params.get('tab')
  const tab: Tab =
    tabParam === 'adresses' ||
    tabParam === 'commandes' ||
    tabParam === 'fidelite'
      ? tabParam
      : 'profil'
  const selectedNumero = params.get('commande')

  const [nom, setNom] = useState(user?.nom ?? '')
  const [telephone, setTelephone] = useState(user?.telephone ?? '')
  const [msg, setMsg] = useState<string | null>(null)

  const [label, setLabel] = useState('Domicile')
  const [adresse, setAdresse] = useState('')
  const [gouvernorat, setGouvernorat] = useState('')
  const [telAdr, setTelAdr] = useState('')
  const [isDefault, setIsDefault] = useState(true)
  const [editIndex, setEditIndex] = useState<number | null>(null)
  const [showAddressForm, setShowAddressForm] = useState(false)

  const [syncedUser, setSyncedUser] = useState(user)
  if (user !== syncedUser) {
    setSyncedUser(user)
    if (user) {
      setNom(user.nom)
      setTelephone(user.telephone ?? '')
    }
  }

  const ordersQuery = useQuery({
    queryKey: ['my-orders'],
    queryFn: fetchMyOrders,
    enabled: Boolean(user),
  })

  const orderDetailQuery = useQuery({
    queryKey: ['my-order', selectedNumero],
    queryFn: () => fetchMyOrder(selectedNumero!),
    enabled: Boolean(user && selectedNumero),
  })

  const refreshUser = async () => {
    const { user: fresh } = await fetchMe()
    if (fresh) setUser(fresh)
  }

  const addAddrMut = useMutation({
    mutationFn: addAddressApi,
    onSuccess: async () => {
      await refreshUser()
      setAdresse('')
      setGouvernorat('')
      setTelAdr('')
      setLabel('Domicile')
      setShowAddressForm(false)
      setMsg(t('account.addressAdded'))
    },
    onError: (err: unknown) => setMsg(apiErrorMessage(err, t, 'auth.error')),
  })

  const removeAddrMut = useMutation({
    mutationFn: removeAddressApi,
    onSuccess: async () => {
      await refreshUser()
      setMsg(t('account.addressRemoved'))
    },
    onError: (err: unknown) => setMsg(apiErrorMessage(err, t, 'auth.error')),
  })

  const updateAddrMut = useMutation({
    mutationFn: ({
      index,
      payload,
    }: {
      index: number
      payload: Parameters<typeof updateAddressApi>[1]
    }) => updateAddressApi(index, payload),
    onSuccess: async () => {
      await refreshUser()
      setEditIndex(null)
      setAdresse('')
      setGouvernorat('')
      setTelAdr('')
      setLabel('Domicile')
      setIsDefault(true)
      setShowAddressForm(false)
      setMsg(t('account.addressUpdated'))
    },
    onError: (err: unknown) => setMsg(apiErrorMessage(err, t, 'auth.error')),
  })

  if (!hydrated) return <PageLoader />
  if (!user) return <Navigate to={lp('/connexion')} replace />
  if (user.role === 'admin') return <Navigate to={lp('/admin')} replace />

  const setTab = (next: Tab) => {
    const p = new URLSearchParams(params)
    p.set('tab', next)
    if (next !== 'commandes') p.delete('commande')
    setParams(p)
  }

  const onSave = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    try {
      await updateProfile({
        nom: nom.trim(),
        // Chaîne vide = supprimer le numéro (`undefined` ne l'effaçait jamais)
        telephone: telephone.trim(),
      })
      setMsg(t('account.saved'))
    } catch (err) {
      setMsg(apiErrorMessage(err, t, 'auth.error'))
    }
  }

  const onAddAddress = (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    const payload = {
      label: label.trim() || 'Domicile',
      adresse: adresse.trim(),
      gouvernorat: gouvernorat.trim(),
      telephone: telAdr.trim() || undefined,
      isDefault,
    }
    if (editIndex != null) {
      updateAddrMut.mutate({ index: editIndex, payload })
      return
    }
    addAddrMut.mutate(payload)
  }

  const startEditAddress = (index: number) => {
    const a = user?.adresses?.[index]
    if (!a) return
    setEditIndex(index)
    setLabel(a.label)
    setAdresse(a.adresse)
    setGouvernorat(a.gouvernorat)
    setTelAdr(a.telephone ?? '')
    setIsDefault(a.isDefault)
    setMsg(null)
  }

  const cancelEditAddress = () => {
    setEditIndex(null)
    setLabel('Domicile')
    setAdresse('')
    setGouvernorat('')
    setTelAdr('')
    setIsDefault(true)
  }

  const tabs: { id: Tab; label: string; icon: IconName }[] = [
    { id: 'profil', label: t('account.profile'), icon: 'user' },
    { id: 'adresses', label: t('account.addresses'), icon: 'package' },
    { id: 'commandes', label: t('account.orders'), icon: 'truck' },
    { id: 'fidelite', label: t('loyalty.tab'), icon: 'star' },
  ]

  const openAddressForm = (index?: number) => {
    if (index != null) startEditAddress(index)
    else cancelEditAddress()
    setShowAddressForm(true)
  }

  return (
    <section className="page-shell account-page animate-fade">
      <header className="account-page-head">
        <h1>{t('account.title')}</h1>
        <p>{t('account.hello', { name: user.nom })}</p>
      </header>

      <div className="account-layout">
        <aside className="account-sidebar">
          <nav className="account-sidebar-nav" aria-label={t('account.title')}>
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`account-sidebar-link${tab === item.id ? ' is-active' : ''}`}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                <Icon name={item.icon} size={16} />
                {item.label}
              </button>
            ))}
            <Link to={lp('/favoris')} className="account-sidebar-link">
              <Icon name="heart" size={16} />
              {t('account.favorites')}
            </Link>
          </nav>
          <button
            type="button"
            className="account-sidebar-link account-sidebar-logout"
            onClick={() => void logout()}
          >
            <Icon name="close" size={16} />
            {t('auth.logout')}
          </button>
        </aside>

        <div className="account-content">
          {msg && <p className="account-msg text-sm text-soft">{msg}</p>}

          {tab === 'profil' && (
            <form
              className="auth-form surface max-w-md p-6"
              onSubmit={(e) => void onSave(e)}
            >
              <label className="field">
                <span>{t('auth.email')}</span>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  readOnly
                  className="field-disabled"
                />
              </label>
              <label className="field">
                <span>{t('checkout.name')}</span>
                <input
                  required
                  minLength={2}
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                />
              </label>
              <label className="field">
                <span>{t('checkout.phone')}</span>
                <input
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                />
              </label>
              <button type="submit" className="btn-primary btn-icon btn-liquid">
                <Icon name="check" size={16} />
                {t('account.save')}
              </button>
            </form>
          )}

          {tab === 'adresses' && (
            <div className="account-addresses-layout">
              <div className="account-addresses-list">
                <div className="account-addresses-toolbar">
                  <h2>{t('account.addresses')}</h2>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => openAddressForm()}
                  >
                    {t('account.addAddress')}
                  </button>
                </div>
                {(user.adresses?.length ?? 0) === 0 && (
                  <p className="empty-state">{t('account.noAddresses')}</p>
                )}
                <ul className="space-y-3">
                  {user.adresses?.map((a, index) => (
                    <li key={`${a.label}-${index}`} className="address-card">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display font-bold">
                            {a.label}
                            {a.isDefault ? (
                              <span className="ms-2 text-xs font-normal text-soft">
                                ({t('account.defaultAddress')})
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1 text-sm">{a.adresse}</p>
                          <p className="text-sm text-soft">{a.gouvernorat}</p>
                          {a.telephone ? (
                            <p className="text-sm text-soft">{a.telephone}</p>
                          ) : null}
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            className="text-xs underline text-soft"
                            onClick={() => openAddressForm(index)}
                          >
                            {t('admin.edit')}
                          </button>
                          {!a.isDefault ? (
                            <button
                              type="button"
                              className="text-xs underline text-soft"
                              onClick={() =>
                                updateAddrMut.mutate({
                                  index,
                                  payload: { isDefault: true },
                                })
                              }
                            >
                              {t('account.setDefault')}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="text-xs underline text-soft"
                            onClick={() => removeAddrMut.mutate(index)}
                          >
                            {t('cart.remove')}
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {showAddressForm ? (
                <form
                  className="auth-form surface p-6 account-address-form"
                  onSubmit={onAddAddress}
                >
                  <h2 className="eyebrow !text-[var(--color-ink)]">
                    {editIndex != null
                      ? t('account.editAddress')
                      : t('account.addAddress')}
                  </h2>
                  <label className="field">
                    <span>{t('account.addressLabel')}</span>
                    <input
                      required
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder={t('account.addressLabelPlaceholder')}
                    />
                  </label>
                  <label className="field">
                    <span>{t('checkout.address')}</span>
                    <textarea
                      required
                      minLength={5}
                      rows={3}
                      value={adresse}
                      onChange={(e) => setAdresse(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>{t('checkout.governorate')}</span>
                    <select
                      className="field-select w-full"
                      required
                      value={gouvernorat}
                      onChange={(e) => setGouvernorat(e.target.value)}
                    >
                      <option value="">
                        {t('checkout.governoratePlaceholder')}
                      </option>
                      {GOVERNORATES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>{t('checkout.phone')}</span>
                    <input
                      value={telAdr}
                      onChange={(e) => setTelAdr(e.target.value)}
                    />
                  </label>
                  <label className="pay-option">
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={(e) => setIsDefault(e.target.checked)}
                    />
                    <span>{t('account.defaultAddress')}</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="btn-primary btn-icon btn-liquid"
                      disabled={addAddrMut.isPending || updateAddrMut.isPending}
                    >
                      <Icon name="check" size={16} />
                      {editIndex != null
                        ? t('account.save')
                        : t('account.addAddress')}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => {
                        cancelEditAddress()
                        setShowAddressForm(false)
                      }}
                    >
                      {t('account.cancel')}
                    </button>
                  </div>
                </form>
              ) : null}
            </div>
          )}

          {tab === 'fidelite' && <LoyaltyPanel />}

          {tab === 'commandes' && (
            <div className="account-grid">
              <div className="surface p-4 sm:p-5">
                <h2 className="eyebrow !text-[var(--color-ink)]">
                  {t('account.orders')}
                </h2>
                {ordersQuery.isPending && (
                  <p className="mt-4 text-soft">{t('order.loading')}</p>
                )}
                {ordersQuery.data?.length === 0 && (
                  <div className="account-empty-orders">
                    <p>{t('account.noOrders')}</p>
                    <Link
                      to={lp('/femme/vetements')}
                      className="btn-primary btn-icon"
                    >
                      <Icon name="spark" size={16} />
                      {t('cart.discoverNew')}
                    </Link>
                  </div>
                )}
                <ul className="mt-4 divide-y divide-[var(--color-line)]">
                  {ordersQuery.data?.map((o) => (
                    <li key={o._id}>
                      <button
                        type="button"
                        className={`order-row${selectedNumero === o.numero ? ' is-active' : ''}`}
                        onClick={() => {
                          const p = new URLSearchParams(params)
                          p.set('tab', 'commandes')
                          p.set('commande', o.numero)
                          setParams(p)
                          void qc.invalidateQueries({
                            queryKey: ['my-order', o.numero],
                          })
                        }}
                      >
                        <span className="order-row-copy">
                          <span className="font-display font-bold block">
                            {o.numero}
                          </span>
                          <span className="order-row-meta">
                            {o.createdAt
                              ? formatDate(o.createdAt)
                              : ''}
                            <span
                              className={`order-status-badge is-${o.statut}`}
                            >
                              {t(`order.status_${o.statut}`, {
                                defaultValue: o.statut,
                              })}
                            </span>
                          </span>
                        </span>
                        <span className="font-semibold">
                          {formatPrice(o.total)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                {!selectedNumero && ordersQuery.data && ordersQuery.data.length > 0 && (
                  <p className="text-soft mt-2">{t('account.selectOrder')}</p>
                )}
                {selectedNumero && orderDetailQuery.isPending && (
                  <p className="text-soft">{t('order.loading')}</p>
                )}
                {orderDetailQuery.data && (
                  <div className="order-track">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-xl font-bold">
                        {orderDetailQuery.data.numero}
                      </h2>
                      <Link
                        to={lp(
                          `/commande/${orderDetailQuery.data.numero}?tel=${encodeURIComponent(orderDetailQuery.data.invite.telephone)}`,
                        )}
                        className="text-sm underline"
                      >
                        {t('account.fullReceipt')}
                      </Link>
                    </div>
                    <p className="mt-2 text-sm text-soft">
                      {t(`order.status_${orderDetailQuery.data.statut}`, {
                        defaultValue: orderDetailQuery.data.statut,
                      })}
                      {' · '}
                      {orderDetailQuery.data.paiement === 'online'
                        ? t('checkout.online')
                        : t('checkout.cod')}
                    </p>

                    <div className="mt-6">
                      <OrderTracking
                        order={orderDetailQuery.data}
                        onChanged={() => {
                          void qc.invalidateQueries({ queryKey: ['my-orders'] })
                          void qc.invalidateQueries({
                            queryKey: ['my-order', selectedNumero],
                          })
                          void qc.invalidateQueries({ queryKey: ['loyalty'] })
                          void refreshUser()
                        }}
                      />
                    </div>

                    <ul className="mt-6 divide-y divide-[var(--color-line)] text-sm">
                      {orderDetailQuery.data.items.map((item, idx) => (
                        <li
                          key={`${item.variantSku}-${idx}`}
                          className="flex justify-between gap-3 py-2"
                        >
                          <span>
                            {item.titre}
                            <span className="block text-soft">
                              {item.taille} · {colorLabel(t, item.couleur)} ×{item.quantite}
                            </span>
                          </span>
                          <span className="font-semibold">
                            {formatPrice(item.prix * item.quantite)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex justify-between font-display font-bold">
                      <span>{t('cart.total')}</span>
                      <span>{formatPrice(orderDetailQuery.data.total)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
