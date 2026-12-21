import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  deleteAdminReview,
  fetchAdminReviews,
  setAdminReviewVisible,
} from '../../lib/api'
import { resolveLocale } from '../../lib/format'
import { Stars } from '../StarRating'

/** Modération des avis clients. */
export function AdminReviews() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const [msg, setMsg] = useState<string | null>(null)

  const reviews = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: fetchAdminReviews,
  })
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin-reviews'] })

  const visibleMut = useMutation({
    mutationFn: (input: { id: string; visible: boolean }) =>
      setAdminReviewVisible(input.id, input.visible),
    onSuccess: refresh,
    onError: (err: Error) => setMsg(err.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteAdminReview(id),
    onSuccess: () => {
      setMsg(t('adminPlus.reviewsDeleted'))
      refresh()
    },
    onError: (err: Error) => setMsg(err.message),
  })

  return (
    <div className="admin-reviews">
      {msg ? (
        <p className="admin-toast" role="status">
          {msg}
        </p>
      ) : null}
      {reviews.isPending ? <p className="text-soft">…</p> : null}
      {reviews.data && reviews.data.length === 0 ? (
        <p className="text-soft">{t('adminPlus.reviewsEmpty')}</p>
      ) : null}
      <ul className="admin-list">
        {reviews.data?.map((review) => (
          <li
            key={review._id}
            className={`admin-list-row admin-review${review.visible ? '' : ' is-hidden'}`}
          >
            <div className="admin-review-body">
              <div className="admin-review-head">
                <Stars value={review.note} />
                <strong>{review.productTitre}</strong>
                {!review.visible ? (
                  <span className="pill">{t('adminPlus.reviewsHidden')}</span>
                ) : null}
                {review.verifie ? (
                  <span className="reviews-verified">{t('reviews.verified')}</span>
                ) : null}
              </div>
              {review.titre ? <p className="font-semibold">{review.titre}</p> : null}
              <p className="text-sm">{review.commentaire}</p>
              <p className="text-soft text-xs">
                {review.auteur}
                {review.createdAt
                  ? ` · ${new Date(review.createdAt).toLocaleDateString(
                      resolveLocale(i18n.language),
                    )}`
                  : ''}
              </p>
            </div>
            <div className="admin-row-actions">
              <button
                type="button"
                className="btn-outline admin-detail-btn"
                disabled={visibleMut.isPending}
                onClick={() =>
                  visibleMut.mutate({ id: review._id, visible: !review.visible })
                }
              >
                {review.visible ? t('adminPlus.reviewsHide') : t('adminPlus.reviewsShow')}
              </button>
              <button
                type="button"
                className="btn-ghost admin-detail-btn admin-danger"
                disabled={deleteMut.isPending}
                onClick={() => {
                  if (window.confirm(t('adminPlus.deleteConfirm'))) {
                    deleteMut.mutate(review._id)
                  }
                }}
              >
                {t('adminPlus.delete')}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
