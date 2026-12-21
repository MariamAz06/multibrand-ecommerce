import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import {
  deleteMyReview,
  fetchMyReview,
  fetchReviews,
  saveReview,
} from '../lib/api'
import { resolveLocale } from '../lib/format'
import { useAuthStore } from '../store/authStore'
import type { MyReview } from '../types'
import { Icon } from './Icon'
import { StarInput, Stars } from './StarRating'

type OwnReview = NonNullable<MyReview['review']>

export function ProductReviews({ slug }: { slug: string }) {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)

  const reviews = useInfiniteQuery({
    queryKey: ['reviews', slug],
    queryFn: ({ pageParam }) => fetchReviews(slug, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  })

  const mine = useQuery({
    queryKey: ['my-review', slug, user?._id],
    queryFn: () => fetchMyReview(slug),
    enabled: Boolean(user),
  })

  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState(0)
  const [titre, setTitre] = useState('')
  const [commentaire, setCommentaire] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)

  const existing = mine.data?.review ?? null

  const fillFrom = (review: OwnReview | null) => {
    setNote(review?.note ?? 0)
    setTitre(review?.titre ?? '')
    setCommentaire(review?.commentaire ?? '')
  }

  const [syncedReview, setSyncedReview] = useState(existing)
  if (existing !== syncedReview) {
    setSyncedReview(existing)
    fillFrom(existing)
  }

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['reviews', slug] })
    void qc.invalidateQueries({ queryKey: ['my-review', slug] })
    void qc.invalidateQueries({ queryKey: ['product', slug] })
  }

  const saveMut = useMutation({
    mutationFn: () =>
      saveReview(slug, {
        note,
        titre: titre.trim(),
        commentaire: commentaire.trim(),
      }),
    onSuccess: () => {
      refresh()
      setEditing(false)
      setMsg({ text: t('reviews.saved'), ok: true })
    },
    onError: (err: Error) => setMsg({ text: err.message, ok: false }),
  })

  const deleteMut = useMutation({
    mutationFn: () => deleteMyReview(slug),
    onSuccess: () => {
      refresh()
      fillFrom(null)
      setEditing(false)
      setMsg({ text: t('reviews.deleted'), ok: true })
    },
    onError: (err: Error) => setMsg({ text: err.message, ok: false }),
  })

  const summary = reviews.data?.pages[0]?.summary
  const items = reviews.data?.pages.flatMap((p) => p.items) ?? []
  const total = summary?.total ?? 0
  const dateFmt = (iso: string) =>
    new Date(iso).toLocaleDateString(resolveLocale(i18n.language), {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  const openForm = () => {
    fillFrom(existing)
    setMsg(null)
    setEditing(true)
  }

  const cancelForm = () => {
    fillFrom(existing)
    setEditing(false)
  }

  const onDelete = () => {
    if (window.confirm(t('reviews.deleteConfirm'))) deleteMut.mutate()
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (note < 1) {
      setMsg({ text: t('reviews.chooseRating'), ok: false })
      return
    }
    saveMut.mutate()
  }

  return (
    <section id="avis" className="reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="reviews-title">
        {t('reviews.title')}
      </h2>

      {summary && total > 0 ? (
        <div className="reviews-head">
          <div className="reviews-average">
            <span className="reviews-average-num">{summary.moyenne.toFixed(1)}</span>
            <Stars value={summary.moyenne} size={18} />
            <span className="text-soft text-sm">
              {t('reviews.count', { count: total })}
            </span>
          </div>
          <ul className="reviews-distribution" aria-hidden="true">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = summary.distribution[String(n)] ?? 0
              return (
                <li key={n}>
                  <span>{n} ★</span>
                  <span className="reviews-bar">
                    <span style={{ width: `${(count / total) * 100}%` }} />
                  </span>
                  <span className="text-soft">{count}</span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      <div className="reviews-form-wrap">
        {!user ? (
          <Link to={lp('/connexion')} className="btn-outline btn-icon reviews-cta">
            <Icon name="user" size={14} />
            {t('reviews.loginToReview')}
          </Link>
        ) : mine.isPending ? null : editing ? (
          <form className="reviews-form" onSubmit={onSubmit} noValidate>
            <p className="eyebrow !text-[var(--color-ink)]">
              {existing ? t('reviews.edit') : t('reviews.write')}
            </p>
            <StarInput value={note} onChange={setNote} label={t('reviews.yourRating')} />
            <label className="field">
              <span>{t('reviews.titleLabel')}</span>
              <input
                value={titre}
                maxLength={120}
                onChange={(e) => setTitre(e.target.value)}
              />
            </label>
            <label className="field">
              <span>{t('reviews.commentLabel')}</span>
              <textarea
                rows={4}
                required
                minLength={3}
                maxLength={2000}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                placeholder={t('reviews.commentHint')}
              />
            </label>
            {mine.data && !mine.data.peutVerifier ? (
              <p className="text-soft text-xs">{t('reviews.verifiedHint')}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="btn-primary btn-icon"
                disabled={saveMut.isPending || commentaire.trim().length < 3}
              >
                <Icon name="check" size={14} />
                {existing ? t('reviews.update') : t('reviews.submit')}
              </button>
              <button type="button" className="btn-ghost" onClick={cancelForm}>
                {t('adminPlus.cancel')}
              </button>
            </div>
          </form>
        ) : existing ? (
          <div className="reviews-mine">
            <p className="eyebrow !text-[var(--color-ink)]">{t('reviews.yours')}</p>
            <Stars value={existing.note} size={16} />
            {existing.titre ? <p className="font-semibold">{existing.titre}</p> : null}
            <p className="text-sm whitespace-pre-line">{existing.commentaire}</p>
            {!existing.visible ? (
              <p className="text-soft text-xs">{t('reviews.hiddenNote')}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-outline" onClick={openForm}>
                {t('reviews.edit')}
              </button>
              <button
                type="button"
                className="btn-ghost admin-danger"
                disabled={deleteMut.isPending}
                onClick={onDelete}
              >
                {t('reviews.delete')}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-primary btn-icon reviews-cta" onClick={openForm}>
            <Icon name="star" size={14} />
            {t('reviews.write')}
          </button>
        )}
        {msg ? (
          <p className={`product-feedback${msg.ok ? ' is-ok' : ''}`} role="status">
            {msg.text}
          </p>
        ) : null}
      </div>

      {reviews.isPending ? (
        <p className="text-soft">…</p>
      ) : reviews.isError ? (
        <p className="text-soft">{t('order.error')}</p>
      ) : items.length === 0 ? (
        <p className="text-soft">{t('reviews.none')}</p>
      ) : (
        <ul className="reviews-list">
          {items.map((r) => (
            <li key={r._id} className="reviews-item">
              <div className="reviews-item-head">
                <Stars value={r.note} size={14} />
                <strong>{r.auteur}</strong>
                {r.verifie ? (
                  <span className="reviews-verified">
                    <Icon name="check" size={11} />
                    {t('reviews.verified')}
                  </span>
                ) : null}
                {r.createdAt ? (
                  <time className="text-soft text-xs reviews-date" dateTime={r.createdAt}>
                    {dateFmt(r.createdAt)}
                  </time>
                ) : null}
              </div>
              {r.titre ? <p className="font-semibold">{r.titre}</p> : null}
              <p className="text-sm whitespace-pre-line">{r.commentaire}</p>
            </li>
          ))}
        </ul>
      )}

      {reviews.hasNextPage ? (
        <button
          type="button"
          className="btn-outline reviews-cta"
          disabled={reviews.isFetchingNextPage}
          onClick={() => void reviews.fetchNextPage()}
        >
          {t('reviews.loadMore')}
        </button>
      ) : null}
    </section>
  )
}
