import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deleteAdminCoupon, updateAdminCoupon } from '../../lib/api'
import { adminErrorMessage } from '../../lib/apiErrors'
import { formatPrice, resolveLocale } from '../../lib/format'
import type { AdminCoupon } from '../../types'

interface Draft {
  valeur: string
  minSousTotal: string
  maxUses: string
  expiresAt: string
}

function toDraft(c: AdminCoupon): Draft {
  return {
    valeur: String(c.valeur),
    minSousTotal: String(c.minSousTotal ?? 0),
    maxUses: String(c.maxUses ?? 0),
    expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '',
  }
}

/** Liste des codes promo : activer/désactiver, modifier, supprimer. */
export function AdminCouponList({ coupons }: { coupons: AdminCoupon[] }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const [editId, setEditId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin-coupons'] })

  const updateMut = useMutation({
    mutationFn: (input: { id: string; body: Parameters<typeof updateAdminCoupon>[1] }) =>
      updateAdminCoupon(input.id, input.body),
    onSuccess: () => {
      setMsg(t('adminPlus.couponUpdated'))
      setEditId(null)
      refresh()
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteAdminCoupon(id),
    onSuccess: () => {
      setMsg(t('adminPlus.couponDeleted'))
      refresh()
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const startEdit = (c: AdminCoupon) => {
    setEditId(c._id)
    setDraft(toDraft(c))
    setMsg(null)
  }

  const save = (c: AdminCoupon) => {
    if (!draft) return
    const valeur = Number(draft.valeur)
    const minSousTotal = Number(draft.minSousTotal || 0)
    const maxUses = Number(draft.maxUses || 0)
    const valid =
      Number.isInteger(valeur) &&
      valeur >= 1 &&
      (c.type !== 'percent' || valeur <= 100) &&
      Number.isInteger(minSousTotal) &&
      minSousTotal >= 0 &&
      Number.isInteger(maxUses) &&
      maxUses >= 0
    if (!valid) {
      setMsg(t('adminPlus.couponInvalid'))
      return
    }
    setMsg(null)
    updateMut.mutate({
      id: c._id,
      body: {
        valeur,
        minSousTotal,
        maxUses,
        // chaîne vide = retirer la date d'expiration (sinon impossible de la supprimer)
        expiresAt: draft.expiresAt
          ? new Date(`${draft.expiresAt}T23:59:59`).toISOString()
          : '',
      },
    })
  }

  return (
    <>
      {msg ? (
        <p className="admin-toast" role="status">
          {msg}
        </p>
      ) : null}
      <ul className="admin-list mt-4">
        {coupons.map((c) => {
          const expired = c.expiresAt ? new Date(c.expiresAt).getTime() < now : false
          return (
            <li key={c._id} className="admin-list-row admin-coupon-row">
              <div>
                <p className="font-display font-bold">{c.code}</p>
                <p className="text-soft text-xs">
                  {c.type === 'percent' ? `${c.valeur}%` : formatPrice(c.valeur)}
                  {' · '}
                  {c.usedCount}/{c.maxUses || '∞'}
                  {' · '}
                  {c.actif ? t('admin.active') : t('admin.inactive')}
                  {c.expiresAt ? (
                    <>
                      {' · '}
                      <span className={expired ? 'admin-expired' : undefined}>
                        {t('adminPlus.couponExpires', {
                          date: new Date(c.expiresAt).toLocaleDateString(
                            resolveLocale(i18n.language),
                          ),
                        })}
                      </span>
                    </>
                  ) : null}
                </p>
                {editId === c._id && draft ? (
                  <div className="admin-coupon-edit">
                    <label className="field">
                      <span>{t('admin.couponValue')}</span>
                      <input
                        type="number"
                        min={1}
                        max={c.type === 'percent' ? 100 : undefined}
                        step={1}
                        value={draft.valeur}
                        onChange={(e) => setDraft({ ...draft, valeur: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>{t('admin.couponMin')}</span>
                      <input
                        type="number"
                        min={0}
                        value={draft.minSousTotal}
                        onChange={(e) =>
                          setDraft({ ...draft, minSousTotal: e.target.value })
                        }
                      />
                    </label>
                    <label className="field">
                      <span>{t('admin.couponMaxUses')}</span>
                      <input
                        type="number"
                        min={0}
                        value={draft.maxUses}
                        onChange={(e) => setDraft({ ...draft, maxUses: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span>{t('adminPlus.couponExpiresField')}</span>
                      <input
                        type="date"
                        value={draft.expiresAt}
                        onChange={(e) =>
                          setDraft({ ...draft, expiresAt: e.target.value })
                        }
                      />
                    </label>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="btn-primary admin-detail-btn"
                        disabled={updateMut.isPending}
                        onClick={() => save(c)}
                      >
                        {t('adminPlus.save')}
                      </button>
                      <button
                        type="button"
                        className="btn-outline admin-detail-btn"
                        onClick={() => setEditId(null)}
                      >
                        {t('adminPlus.cancel')}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className="btn-outline admin-detail-btn"
                  disabled={updateMut.isPending}
                  onClick={() =>
                    updateMut.mutate({ id: c._id, body: { actif: !c.actif } })
                  }
                >
                  {c.actif ? t('adminPlus.couponToggleOff') : t('adminPlus.couponToggleOn')}
                </button>
                <button
                  type="button"
                  className="btn-outline admin-detail-btn"
                  onClick={() => (editId === c._id ? setEditId(null) : startEdit(c))}
                >
                  {t('adminPlus.couponEdit')}
                </button>
                <button
                  type="button"
                  className="btn-ghost admin-detail-btn admin-danger"
                  disabled={deleteMut.isPending}
                  onClick={() => {
                    if (window.confirm(t('adminPlus.deleteConfirm'))) {
                      deleteMut.mutate(c._id)
                    }
                  }}
                >
                  {t('adminPlus.delete')}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
