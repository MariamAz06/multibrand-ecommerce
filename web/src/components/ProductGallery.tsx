import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { swipeStep, wrapIndex } from '../lib/swipe'
import { Icon } from './Icon'
import { SmartImage } from './SmartImage'

function sourceWidthHint(src: string): number {
  try {
    const w = new URL(src).searchParams.get('w')
    if (w) return Number(w)
  } catch {
    /* ignore */
  }
  return 1200
}

function GalleryImage({
  src,
  alt,
  priority,
}: {
  src: string
  alt: string
  priority: boolean
}) {
  const [fit, setFit] = useState<'cover' | 'contain'>(() =>
    sourceWidthHint(src) >= 1200 ? 'cover' : 'contain',
  )

  return (
    <SmartImage
      src={src}
      alt={alt}
      width={1200}
      height={1600}
      aspectRatio="3 / 4"
      priority={priority}
      maxWidth={1600}
      sizes="(max-width: 1024px) 100vw, 50vw"
      objectFit={fit}
      className={`product-split-smart product-gallery-main is-fit-${fit}`}
      imgClassName={`product-gallery-photo is-fit-${fit}`}
      onLoad={(e) => {
        const img = e.currentTarget
        if (img.naturalWidth > 0 && img.naturalWidth < 1200) setFit('contain')
      }}
    />
  )
}

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const { t, i18n } = useTranslation()
  const [index, setIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const stageRef = useRef<HTMLButtonElement>(null)
  const thumbsRef = useRef<HTMLUListElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const count = images.length
  const rtl = i18n.dir() === 'rtl'

  useEffect(() => {
    const thumb = thumbsRef.current?.children[index] as HTMLElement | undefined
    thumb?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [index])

  if (count === 0) {
    return (
      <div className="product-gallery-placeholder" role="img" aria-label={t('product.photoSoon')}>
        <span aria-hidden="true">PL</span>
      </div>
    )
  }

  const go = (next: number) => {
    setZoomed(false)
    setIndex(wrapIndex(next, count))
  }

  const setOrigin = (clientX: number, clientY: number) => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const ox = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))
    const oy = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100))
    stage.style.setProperty('--gallery-ox', `${ox}%`)
    stage.style.setProperty('--gallery-oy', `${oy}%`)
  }

  const onStageClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (swiped.current) {
      swiped.current = false
      return
    }
    // detail === 0 : activation clavier, on zoome au centre
    if (e.detail === 0) {
      stageRef.current?.style.setProperty('--gallery-ox', '50%')
      stageRef.current?.style.setProperty('--gallery-oy', '50%')
    } else if (!zoomed) {
      setOrigin(e.clientX, e.clientY)
    }
    setZoomed((z) => !z)
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse') return
    drag.current = { x: e.clientX, y: e.clientY }
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (zoomed) setOrigin(e.clientX, e.clientY)
  }

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    drag.current = null
    if (!start || zoomed || count < 2) return
    const step = swipeStep(e.clientX - start.x, e.clientY - start.y, rtl ? 'rtl' : 'ltr')
    if (step !== 0) {
      swiped.current = true
      go(index + step)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (count < 2) return
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft'
    if (e.key === forward) go(index + 1)
    else if (e.key === backward) go(index - 1)
    else if (e.key === 'Escape' && zoomed) setZoomed(false)
    else return
    e.preventDefault()
  }

  return (
    <section
      className="pdp-gallery"
      aria-roledescription={t('gallery.roledescription')}
      aria-label={t('gallery.label', { title })}
      onKeyDown={onKeyDown}
    >
      <div className="pdp-gallery__viewport">
        <button
          ref={stageRef}
          type="button"
          className={`pdp-gallery__stage${zoomed ? ' is-zoomed' : ''}`}
          aria-pressed={zoomed}
          aria-label={zoomed ? t('gallery.zoomOut') : t('gallery.zoomIn')}
          onClick={onStageClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setZoomed(false)
          }}
        >
          <GalleryImage
            key={images[index]}
            src={images[index]}
            alt={t('gallery.imageAlt', { title, n: index + 1, total: count })}
            priority={index === 0}
          />
        </button>

        {count > 1 ? (
          <>
            <button
              type="button"
              className="pdp-gallery__nav is-prev"
              aria-label={t('gallery.previous')}
              onClick={() => go(index - 1)}
            >
              <Icon name="arrowLeft" size={18} />
            </button>
            <button
              type="button"
              className="pdp-gallery__nav is-next"
              aria-label={t('gallery.next')}
              onClick={() => go(index + 1)}
            >
              <Icon name="arrowRight" size={18} />
            </button>
            <p className="pdp-gallery__counter" aria-live="polite">
              <span aria-hidden="true">
                {index + 1} / {count}
              </span>
              <span className="sr-only">
                {t('gallery.position', { n: index + 1, total: count })}
              </span>
            </p>
          </>
        ) : null}
        <span className="pdp-gallery__hint" aria-hidden="true">
          <Icon name={zoomed ? 'minus' : 'plus'} size={14} />
        </span>
      </div>

      {count > 1 ? (
        <ul ref={thumbsRef} className="product-gallery-thumbs" aria-label={t('gallery.thumbnails')}>
          {images.map((src, i) => (
            <li key={`${src}-${i}`}>
              <button
                type="button"
                className={`product-gallery-thumb${index === i ? ' is-active' : ''}`}
                onClick={() => go(i)}
                aria-label={t('gallery.show', { n: i + 1, total: count })}
                aria-current={index === i ? 'true' : undefined}
              >
                <SmartImage src={src} alt="" aspectRatio="3 / 4" maxWidth={240} sizes="72px" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
