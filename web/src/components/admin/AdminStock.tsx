import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adjustAdminVariantStock, fetchAdminStock } from '../../lib/api'
import { adminErrorMessage } from '../../lib/apiErrors'

const MAX_STOCK = 100_000

/** Variantes en rupture / stock bas, abonnés « prévenez-moi », réapprovisionnement rapide. */
export function AdminStock() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [seuil, setSeuil] = useState(3)
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<string | null>(null)

  const stock = useQuery({
    queryKey: ['admin-stock', seuil],
    queryFn: () => fetchAdminStock(seuil),
  })

  // Mise à jour atomique côté serveur : n'écrase pas les ventes survenues entre-temps sur les autres variantes
  const restockMut = useMutation({
    mutationFn: (input: { productId: string; sku: string; value: number }) =>
      adjustAdminVariantStock(input.productId, input.sku, { stock: input.value }),
    onSuccess: (_res, input) => {
      void qc.invalidateQueries({ queryKey: ['admin-stock'] })
      void qc.invalidateQueries({ queryKey: ['admin-products'] })
      void qc.invalidateQueries({ queryKey: ['admin-dash'] })
      setEdits((prev) => {
        const next = { ...prev }
        delete next[`${input.productId}:${input.sku}`]
        return next
      })
      setMsg(t('admin.productUpdated'))
    },
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const data = stock.data

  return (
    <div className="admin-stock">
      {msg ? (
        <p className="admin-toast" role="status">
          {msg}
        </p>
      ) : null}

      <div className="admin-stats">
        <div>
          <p className="eyebrow">{t('adminPlus.stockOut')}</p>
          <p className="font-display mt-2 text-3xl font-bold">{data?.ruptures ?? '—'}</p>
        </div>
        <div>
          <p className="eyebrow">{t('adminPlus.stockLow')}</p>
          <p className="font-display mt-2 text-3xl font-bold">{data?.stockBas ?? '—'}</p>
        </div>
        <div>
          <p className="eyebrow">{t('adminPlus.stockWaiting')}</p>
          <p className="font-display mt-2 text-3xl font-bold">
            {data?.abonnesEnAttente ?? '—'}
          </p>
        </div>
        <div>
          <label className="field">
            <span className="eyebrow">{t('adminPlus.stockThreshold')}</span>
            <input
              type="number"
              min={0}
              max={50}
              value={seuil}
              onChange={(e) =>
                setSeuil(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
              }
            />
          </label>
        </div>
      </div>

      {stock.isPending ? <p className="text-soft mt-4">…</p> : null}
      {data && data.items.length === 0 ? (
        <p className="text-soft mt-6">{t('adminPlus.stockEmpty')}</p>
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="admin-table-panel mt-4">
          <div className="admin-table-scroll">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>{t('admin.products')}</th>
                  <th>{t('admin.sku')}</th>
                  <th>{t('admin.stock')}</th>
                  <th>{t('adminPlus.stockWaiting')}</th>
                  <th>
                    <span className="sr-only">{t('admin.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const key = `${item.productId}:${item.sku}`
                  const value = edits[key] ?? ''
                  const parsed = Number(value)
                  const valid =
                    value !== '' &&
                    Number.isInteger(parsed) &&
                    parsed >= 0 &&
                    parsed <= MAX_STOCK
                  return (
                    <tr key={key}>
                      <td>
                        <span className="admin-table-primary">{item.titre}</span>
                        <span className="admin-table-secondary">
                          {item.marque} · {item.taille} / {item.couleur}
                        </span>
                      </td>
                      <td>{item.sku}</td>
                      <td>
                        <span
                          className={`stock-level is-${item.niveau}`}
                        >
                          {item.niveau === 'rupture'
                            ? t('adminPlus.stockLevelOut')
                            : t('adminPlus.stockLevelLow')}
                        </span>{' '}
                        {t('adminPlus.stockUnits', { n: item.stock })}
                      </td>
                      <td>
                        {item.abonnes > 0
                          ? t('adminPlus.stockWaitingN', { n: item.abonnes })
                          : '—'}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <input
                            type="number"
                            min={0}
                            max={MAX_STOCK}
                            step={1}
                            className="admin-stock-input"
                            aria-label={t('adminPlus.restock')}
                            placeholder={t('adminPlus.restock')}
                            value={value}
                            onChange={(e) =>
                              setEdits((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="btn-outline admin-detail-btn"
                            disabled={!valid || restockMut.isPending}
                            onClick={() =>
                              restockMut.mutate({
                                productId: item.productId,
                                sku: item.sku,
                                value: parsed,
                              })
                            }
                          >
                            {t('adminPlus.restockSave')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  )
}
