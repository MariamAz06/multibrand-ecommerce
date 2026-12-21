/** Rewrite CDN image URLs for responsive delivery (Unsplash). */

const WIDTHS = [320, 480, 640, 800, 1200, 1600, 2400] as const

function isUnsplash(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'images.unsplash.com' || host.endsWith('.unsplash.com')
  } catch {
    return false
  }
}

/** Force width / quality / format on an Unsplash URL. */
export function sizedImageUrl(
  src: string,
  width: number,
  quality = 75,
): string {
  if (!isUnsplash(src)) return src
  try {
    const u = new URL(src)
    u.searchParams.set('auto', 'format')
    u.searchParams.set('fit', 'crop')
    u.searchParams.set('w', String(width))
    u.searchParams.set('q', String(quality))
    return u.toString()
  } catch {
    return src
  }
}

export function buildSrcSet(src: string, maxWidth = 1600): string | undefined {
  if (!isUnsplash(src)) return undefined
  return WIDTHS.filter((w) => w <= maxWidth)
    .map((w) => `${sizedImageUrl(src, w)} ${w}w`)
    .join(', ')
}
