import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useLocalePath } from '../hooks/useLocalePath'
import {
  deleteMyReview,
  fetchMyReview,
  fetchReviews,
  saveReview,
} from '../lib/api'
import { apiErrorMessage } from '../lib/apiErrors'
import { formatRating, resolveLocale } from '../lib/format'
import { progressStyle } from '../lib/motion'
import { useAuthStore } from '../store/authStore'
import type { MyReview, ReviewSort, ReviewSummary } from '../types'
import { Icon } from './Icon'
import { StarInput, Stars } from './StarRating'
import { Badge, Button, Input, Select, Skeleton, Textarea } from './ui'

type OwnReview = NonNullable<MyReview['review']>

const RATINGS = [5, 4, 3, 2, 1] as const

export function ReviewsSummary({ summary }: { summary: ReviewSummary }) {
  const { t, i18n } = useTranslation()
  const pctFmt = new Intl.NumberFormat(resolveLocale(i18n.language), {
    style: 'percent',
    maximumFractionDigits: 0,
  })
  const total = summary.total

  return (
    <div className="reviews-head">
      <div className="reviews-average">
        <span className="reviews-average-num">
          {formatRating(summary.moyenne, i18n.language)}
        </span>
        <Stars value={summary.moyenne} size={18} />
        <span className="text-soft text-sm">{t('reviews.count', { count: total })}</span>
        {(summary.verifies ?? 0) > 0 ? (
          <span className="reviews-verified-share">
            <Icon name="check" size={12} />
            {t('reviews.verifiedShare', { count: summary.verifies, total })}
          </span>
        ) : null}
      </div>
      <ul className="reviews-distribution" aria-label={t('reviews.distribution')}>
        {RATINGS.map((n) => {
          const count = summary.distribution[String(n)] ?? 0
          const share = total > 0 ? count / total : 0
          return (
            <li key={n}>
              <span aria-hidden="true" className="reviews-distribution__label">
                {n} <span className="reviews-distribution__star">★</span>
              </span>
              <span className="reviews-bar" aria-hidden="true">
                <span style={progressStyle(share)} />
              </span>
              <span aria-hidden="true" className="reviews-distribution__value">
                {pctFmt.format(share)}
              </span>
              <span className="sr-only">
                {t('reviews.distributionRow', {
                  n,
                  count,
                  percent: pctFmt.format(share),
                })}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ProductReviews({ slug }: { slug: string }) {
  const { t, i18n } = useTranslation()
  const lp = useLocalePath()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const sortId = useId()
  const [sort, setSort] = useState<ReviewSort>('recent')

  const reviews = useInfiniteQuery({
    queryKey: ['reviews', slug, sort],
    queryFn: ({ pageParam }) => fetchReviews(slug, pageParam, sort),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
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
    onError: (err) => setMsg({ text: apiErrorMessage(err, t, 'reviews.error'), ok: false }),
  })

  const deleteMut = useMutation({
    mutationFn: () => deleteMyReview(slug),
    onSuccess: () => {
      refresh()
      fillFrom(null)
      setEditing(false)
      setMsg({ text: t('reviews.deleted'), ok: true })
    },
    onError: (err) => setMsg({ text: apiErrorMessage(err, t, 'reviews.error'), ok: false }),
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

      {summary && total > 0 ? <ReviewsSummary summary={summary} /> : null}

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
            <Input
              id={`${sortId}-titre`}
              label={t('reviews.titleLabel')}
              value={titre}
              maxLength={120}
              onChange={(e) => setTitre(e.target.value)}
            />
            <Textarea
              id={`${sortId}-commentaire`}
              label={t('reviews.commentLabel')}
              rows={4}
              required
              minLength={3}
              maxLength={2000}
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder={t('reviews.commentHint')}
            />
            {mine.data && !mine.data.peutVerifier ? (
              <p className="text-soft text-xs">{t('reviews.verifiedHint')}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                loading={saveMut.isPending}
                disabled={commentaire.trim().length < 3}
                icon={<Icon name="check" size={14} />}
              >
                {existing ? t('reviews.update') : t('reviews.submit')}
              </Button>
              <Button variant="ghost" onClick={cancelForm}>
                {t('adminPlus.cancel')}
              </Button>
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
              <Button variant="outline" onClick={openForm}>
                {t('reviews.edit')}
              </Button>
              <Button variant="ghost" loading={deleteMut.isPending} onClick={onDelete}>
                {t('reviews.delete')}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            className="reviews-cta"
            icon={<Icon name="star" size={14} />}
            onClick={openForm}
          >
            {t('reviews.write')}
          </Button>
        )}
        {msg ? (
          <p className={`product-feedback${msg.ok ? ' is-ok' : ''}`} role="status">
            {msg.text}
          </p>
        ) : null}
      </div>

      {total > 1 ? (
        <div className="reviews-toolbar">
          <p className="reviews-toolbar__legend">
            <Badge tone="signal" solid className="reviews-verified">
              <Icon name="check" size={11} />
              {t('reviews.verified')}
            </Badge>
            <span className="text-soft text-xs">{t('reviews.verifiedLegend')}</span>
          </p>
          <div className="reviews-sort">
            <Select
              id={`${sortId}-sort`}
              label={t('reviews.sortLabel')}
              value={sort}
              onChange={(e) => setSort(e.target.value as ReviewSort)}
              options={[
                { value: 'recent', label: t('reviews.sortRecent') },
                { value: 'top', label: t('reviews.sortTop') },
              ]}
            />
          </div>
        </div>
      ) : null}

      {reviews.isPending ? (
        <div className="reviews-list" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="reviews-item">
              <Skeleton variant="text" width="30%" height={12} />
              <Skeleton variant="text" width="85%" height={12} />
              <Skeleton variant="text" width="60%" height={12} />
            </div>
          ))}
        </div>
      ) : reviews.isError ? (
        <p className="text-soft" role="alert">
          {apiErrorMessage(reviews.error, t, 'reviews.loadError')}
        </p>
      ) : items.length === 0 ? (
        <p className="text-soft">{t('reviews.none')}</p>
      ) : (
        <ul className="reviews-list" aria-busy={reviews.isPlaceholderData || undefined}>
          {items.map((r) => (
            <li key={r._id} className="reviews-item">
              <div className="reviews-item-head">
                <Stars value={r.note} size={14} />
                <strong>{r.auteur}</strong>
                {r.verifie ? (
                  <Badge tone="signal" solid className="reviews-verified">
                    <Icon name="check" size={11} />
                    {t('reviews.verified')}
                  </Badge>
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
        <Button
          variant="outline"
          className="reviews-cta"
          loading={reviews.isFetchingNextPage}
          onClick={() => void reviews.fetchNextPage()}
        >
          {t('reviews.loadMore')}
        </Button>
      ) : null}
    </section>
  )
}
