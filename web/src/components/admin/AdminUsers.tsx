import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchAdminUsers, updateAdminUser } from '../../lib/api'
import { adminErrorMessage } from '../../lib/apiErrors'
import { formatPrice, resolveLocale } from '../../lib/format'
import { useAuthStore } from '../../store/authStore'
import type { AdminUser } from '../../types'
import { Icon } from '../Icon'

/** Gestion des clients : recherche, rôle, blocage, ajustement de points. */
export function AdminUsers() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const meId = useAuthStore((s) => s.user?._id)
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(q.trim()), 300)
    return () => window.clearTimeout(id)
  }, [q])

  const users = useQuery({
    queryKey: ['admin-users', debounced],
    queryFn: () => fetchAdminUsers({ q: debounced || undefined }),
  })

  const mut = useMutation({
    mutationFn: (input: {
      id: string
      body: Parameters<typeof updateAdminUser>[1]
    }) => updateAdminUser(input.id, input.body),
    onSuccess: () => {
      setMsg(t('adminPlus.userUpdated'))
      void qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const adjustPoints = (user: AdminUser) => {
    const raw = window.prompt(t('adminPlus.userAdjustPrompt'), '')
    if (raw === null) return
    const n = Number(raw.trim())
    if (raw.trim() === '' || !Number.isInteger(n) || n === 0 || Math.abs(n) > 100_000) {
      setMsg(t('adminPlus.userAdjustInvalid'))
      return
    }
    setMsg(null)
    mut.mutate({ id: user._id, body: { ajustementPoints: n } })
  }

  const changeRole = (user: AdminUser, role: 'client' | 'admin') => {
    if (role === user.role) return
    if (!window.confirm(t('adminPlus.userRoleConfirm', { name: user.nom }))) return
    setMsg(null)
    mut.mutate({ id: user._id, body: { role } })
  }

  const toggleBlocked = (user: AdminUser) => {
    // Bloquer coupe l'accès du client ; débloquer est sans risque
    if (user.actif && !window.confirm(t('adminPlus.userBlockConfirm', { name: user.nom }))) {
      return
    }
    setMsg(null)
    mut.mutate({ id: user._id, body: { actif: !user.actif } })
  }

  return (
    <div className="admin-users">
      {msg ? (
        <p className="admin-toast" role="status">
          {msg}
        </p>
      ) : null}

      <div className="admin-table-toolbar">
        <label className="admin-search">
          <Icon name="search" size={16} />
          <span className="sr-only">{t('adminPlus.usersSearch')}</span>
          <input
            type="search"
            placeholder={t('adminPlus.usersSearch')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>

      {users.isPending ? <p className="text-soft mt-4">…</p> : null}
      {users.data ? (
        <div className="admin-table-panel mt-4">
          <div className="admin-table-scroll">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>{t('adminPlus.tabUsers')}</th>
                  <th>{t('adminPlus.userRole')}</th>
                  <th>{t('loyalty.title')}</th>
                  <th>{t('admin.orders')}</th>
                  <th>
                    <span className="sr-only">{t('admin.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.data.map((user) => (
                  <tr key={user._id} className={user.actif ? '' : 'is-blocked'}>
                    <td>
                      <span className="admin-table-primary">
                        {user.nom}
                        {!user.actif ? (
                          <span className="pill ms-2">{t('adminPlus.userBlocked')}</span>
                        ) : null}
                      </span>
                      <span className="admin-table-secondary">
                        {user.email}
                        {user.telephone ? ` · ${user.telephone}` : ''}
                      </span>
                      {user.createdAt ? (
                        <span className="admin-table-secondary">
                          {new Date(user.createdAt).toLocaleDateString(
                            resolveLocale(i18n.language),
                          )}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <select
                        className="field-select"
                        aria-label={t('adminPlus.userRole')}
                        value={user.role}
                        disabled={mut.isPending || user._id === meId}
                        onChange={(e) =>
                          changeRole(user, e.target.value as 'client' | 'admin')
                        }
                      >
                        <option value="client">{t('adminPlus.roleClient')}</option>
                        <option value="admin">{t('adminPlus.roleAdmin')}</option>
                      </select>
                    </td>
                    <td>{t('adminPlus.userPoints', { n: user.pointsFidelite })}</td>
                    <td>
                      {t('adminPlus.userOrders', { n: user.commandes })}
                      <span className="admin-table-secondary">
                        {t('adminPlus.userSpent', { amount: formatPrice(user.depense) })}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn-outline admin-detail-btn"
                          onClick={() => adjustPoints(user)}
                          disabled={mut.isPending}
                        >
                          {t('adminPlus.userAdjust')}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost admin-detail-btn"
                          onClick={() => toggleBlocked(user)}
                          disabled={mut.isPending || user._id === meId}
                        >
                          {user.actif
                            ? t('adminPlus.userBlock')
                            : t('adminPlus.userUnblock')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  )
}
