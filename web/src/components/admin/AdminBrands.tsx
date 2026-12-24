import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import {
  createAdminBrand,
  deleteAdminBrand,
  fetchAdminBrands,
  updateAdminBrand,
} from '../../lib/api'
import { adminErrorMessage } from '../../lib/apiErrors'
import { slugify } from '../../lib/slug'
import type { AdminBrand, AdminBrandPayload, LocalizedText } from '../../types'

const LANGS = ['fr', 'en', 'ar'] as const

function toLocalized(value: LocalizedText | string | undefined): LocalizedText {
  if (!value) return { fr: '', en: '', ar: '' }
  if (typeof value === 'string') return { fr: value, en: value, ar: value }
  return { fr: value.fr ?? '', en: value.en ?? '', ar: value.ar ?? '' }
}

interface FormState {
  nom: LocalizedText
  description: LocalizedText
  slug: string
  logo: string
  paysOrigine: string
  siteOfficiel: string
  actif: boolean
}

const EMPTY: FormState = {
  nom: { fr: '', en: '', ar: '' },
  description: { fr: '', en: '', ar: '' },
  slug: '',
  logo: '',
  paysOrigine: '',
  siteOfficiel: '',
  actif: true,
}

/** CRUD des marques. */
export function AdminBrands() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [msg, setMsg] = useState<string | null>(null)

  const brands = useQuery({ queryKey: ['admin-brands'], queryFn: fetchAdminBrands })

  const done = (message: string) => {
    setMsg(message)
    setEditing(null)
    void qc.invalidateQueries({ queryKey: ['admin-brands'] })
  }

  const saveMut = useMutation({
    mutationFn: (payload: { id: string | null; body: AdminBrandPayload }) =>
      payload.id
        ? updateAdminBrand(payload.id, payload.body)
        : createAdminBrand(payload.body),
    onSuccess: () => done(t('adminPlus.brandSaved')),
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteAdminBrand(id),
    onSuccess: () => done(t('adminPlus.brandDeleted')),
    onError: (err: unknown) => setMsg(adminErrorMessage(err, t)),
  })

  const startEdit = (brand: AdminBrand | null) => {
    setMsg(null)
    if (!brand) {
      setForm(EMPTY)
      setEditing('new')
      return
    }
    setForm({
      nom: toLocalized(brand.nom),
      description: toLocalized(brand.description),
      slug: brand.slug,
      logo: brand.logo ?? '',
      paysOrigine: brand.paysOrigine ?? '',
      siteOfficiel: brand.siteOfficiel ?? '',
      actif: brand.actif !== false,
    })
    setEditing(brand._id)
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const creating = editing === 'new'
    // En édition, une chaîne vide efface le champ côté serveur ; à la création on l'omet
    const optional = (value: string) => {
      const v = value.trim()
      return v || (creating ? undefined : '')
    }
    const body: AdminBrandPayload = {
      nom: form.nom,
      description: form.description,
      slug: form.slug.trim() ? slugify(form.slug) : undefined,
      logo: optional(form.logo),
      paysOrigine: optional(form.paysOrigine),
      siteOfficiel: optional(form.siteOfficiel),
      actif: form.actif,
    }
    saveMut.mutate({ id: creating ? null : editing, body })
  }

  const onDelete = (brand: AdminBrand) => {
    if (window.confirm(t('adminPlus.deleteConfirm'))) deleteMut.mutate(brand._id)
  }

  return (
    <div className="admin-brands">
      {msg ? (
        <p className="admin-toast" role="status">
          {msg}
        </p>
      ) : null}

      <div className="admin-table-toolbar">
        <button type="button" className="btn-primary" onClick={() => startEdit(null)}>
          {t('adminPlus.brandCreate')}
        </button>
      </div>

      {editing ? (
        <form className="admin-panel admin-brand-form" onSubmit={onSubmit}>
          <h3 className="eyebrow !text-[var(--color-ink)]">
            {editing === 'new' ? t('adminPlus.brandCreate') : t('adminPlus.brandEdit')}
          </h3>
          <div className="admin-brand-grid">
            {LANGS.map((lang) => (
              <label className="field" key={`n-${lang}`}>
                <span>
                  {t('adminPlus.brandName')} ({lang.toUpperCase()})
                </span>
                <input
                  required
                  value={form.nom[lang]}
                  dir={lang === 'ar' ? 'rtl' : undefined}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nom: { ...f.nom, [lang]: e.target.value } }))
                  }
                />
              </label>
            ))}
            {LANGS.map((lang) => (
              <label className="field" key={`d-${lang}`}>
                <span>
                  {t('adminPlus.brandDescription')} ({lang.toUpperCase()})
                </span>
                <textarea
                  required
                  rows={3}
                  value={form.description[lang]}
                  dir={lang === 'ar' ? 'rtl' : undefined}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      description: { ...f.description, [lang]: e.target.value },
                    }))
                  }
                />
              </label>
            ))}
            <label className="field">
              <span>{t('adminPlus.brandSlug')}</span>
              <input
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>{t('adminPlus.brandCountry')}</span>
              <input
                value={form.paysOrigine}
                onChange={(e) => setForm((f) => ({ ...f, paysOrigine: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>{t('adminPlus.brandSite')}</span>
              <input
                type="url"
                value={form.siteOfficiel}
                onChange={(e) => setForm((f) => ({ ...f, siteOfficiel: e.target.value }))}
              />
            </label>
            <label className="field">
              <span>{t('adminPlus.brandLogo')}</span>
              <input
                type="url"
                value={form.logo}
                onChange={(e) => setForm((f) => ({ ...f, logo: e.target.value }))}
              />
            </label>
            <label className="admin-check">
              <input
                type="checkbox"
                checked={form.actif}
                onChange={(e) => setForm((f) => ({ ...f, actif: e.target.checked }))}
              />
              <span>{t('admin.active')}</span>
            </label>
          </div>
          <div className="admin-row-actions mt-4">
            <button type="submit" className="btn-primary" disabled={saveMut.isPending}>
              {t('adminPlus.save')}
            </button>
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>
              {t('adminPlus.cancel')}
            </button>
          </div>
        </form>
      ) : null}

      {brands.isPending ? <p className="text-soft mt-4">…</p> : null}
      {brands.data ? (
        <ul className="admin-list mt-4">
          {brands.data.map((brand) => {
            const nom = toLocalized(brand.nom)
            return (
              <li key={brand._id} className="admin-list-row">
                <div>
                  <p className="font-semibold">{nom.fr || nom.en}</p>
                  <p className="text-soft text-xs">
                    /{brand.slug}
                    {brand.paysOrigine ? ` · ${brand.paysOrigine}` : ''}
                    {brand.actif === false ? ` · ${t('adminPlus.brandInactive')}` : ''}
                  </p>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="btn-outline admin-detail-btn"
                    onClick={() => startEdit(brand)}
                  >
                    {t('adminPlus.edit')}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost admin-detail-btn admin-danger"
                    onClick={() => onDelete(brand)}
                    disabled={deleteMut.isPending}
                  >
                    {t('adminPlus.delete')}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
