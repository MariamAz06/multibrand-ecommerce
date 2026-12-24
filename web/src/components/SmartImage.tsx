import {
  useState,
  type ImgHTMLAttributes,
  type CSSProperties,
} from 'react'
import { buildSrcSet, sizedImageUrl } from '../lib/imageUrl'

type SmartImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'onError' | 'onLoad'
> & {
  src?: string | null
  alt: string
  aspectRatio?: string
  priority?: boolean
  className?: string
  imgClassName?: string
  objectPosition?: string
  objectFit?: 'cover' | 'contain'
  /** Max width used for Unsplash `w` / srcSet (default 1200). */
  maxWidth?: number
  sizes?: string
  onLoad?: ImgHTMLAttributes<HTMLImageElement>['onLoad']
}

export function SmartImage({
  src,
  alt,
  aspectRatio = '3 / 4',
  priority = false,
  className = '',
  imgClassName = '',
  objectPosition,
  objectFit,
  width,
  height,
  maxWidth = 800,
  sizes = '(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw',
  onLoad,
  ...rest
}: SmartImageProps) {
  // L'état est rattaché à la `src` : quand elle change (carrousel, changement de variante),
  // on repart de « loading » au lieu de garder « error » / « ready » de l'image précédente.
  const [state, setState] = useState<{
    src: string | null | undefined
    status: 'ready' | 'error'
  } | null>(null)
  const status: 'loading' | 'ready' | 'error' = !src
    ? 'error'
    : state?.src === src
      ? state.status
      : 'loading'

  // Keep a definite box: absolute <img> is out of flow, so the wrapper
  // must always reserve space via aspect-ratio (never collapse to 0).
  const style: CSSProperties = {
    aspectRatio:
      aspectRatio ||
      (width && height ? `${Number(width)} / ${Number(height)}` : '3 / 4'),
  }

  if (!src || status === 'error') {
    return (
      <div
        className={`smart-image smart-image--fallback ${className}`.trim()}
        style={style}
        role="img"
        aria-label={alt || 'Pour L Ameni'}
      >
        <span className="smart-image-monogram" aria-hidden="true">
          PL
        </span>
      </div>
    )
  }

  const displayWidth = Math.min(maxWidth, 1600)
  const displaySrc = sizedImageUrl(src, displayWidth)
  const srcSet = buildSrcSet(src, maxWidth)

  return (
    <div
      className={`smart-image${status === 'ready' ? ' is-ready' : ''} ${className}`.trim()}
      style={style}
    >
      <div className="smart-image-placeholder" aria-hidden="true" />
      <img
        {...rest}
        src={displaySrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        className={`smart-image-img ${imgClassName}`.trim()}
        style={{
          ...(objectPosition ? { objectPosition } : null),
          ...(objectFit ? { objectFit } : null),
        }}
        onLoad={(e) => {
          setState({ src, status: 'ready' })
          onLoad?.(e)
        }}
        onError={() => setState({ src, status: 'error' })}
      />
    </div>
  )
}
