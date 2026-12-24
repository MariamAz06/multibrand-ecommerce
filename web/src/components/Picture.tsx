import { forwardRef, type ImgHTMLAttributes } from 'react'

type PictureProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'width' | 'height'> & {
  /** Image source dans /public (png / jpg) : les variantes `<nom>-<w>.avif|webp` viennent de `npm run images` */
  src: string
  /** Largeurs générées par scripts/optimize-images.mjs */
  widths: readonly number[]
  /** Dimensions intrinsèques de la source : réservent la place (pas de CLS) */
  width: number
  height: number
  sizes?: string
  /** Image LCP : chargement immédiat et prioritaire */
  priority?: boolean
}

function variants(src: string, widths: readonly number[], ext: 'avif' | 'webp') {
  const base = src.replace(/\.(png|jpe?g)$/i, '')
  return widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(', ')
}

/** Image locale responsive : AVIF, WebP puis la source d'origine en repli */
export const Picture = forwardRef<HTMLImageElement, PictureProps>(function Picture(
  { src, widths, width, height, sizes = '100vw', priority = false, alt, ...rest },
  ref,
) {
  return (
    <picture>
      <source type="image/avif" srcSet={variants(src, widths, 'avif')} sizes={sizes} />
      <source type="image/webp" srcSet={variants(src, widths, 'webp')} sizes={sizes} />
      <img
        ref={ref}
        {...rest}
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding={priority ? 'sync' : 'async'}
      />
    </picture>
  )
})
