import { Icon } from './Icon'

/** Fallback Suspense — marque + stroke loader. */
export function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader-mark" aria-hidden="true">
        L
      </span>
      <Icon name="loader" size={22} className="page-loader-spin" />
      <span className="sr-only">…</span>
    </div>
  )
}
