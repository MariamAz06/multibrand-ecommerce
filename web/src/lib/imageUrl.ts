/** Rewrite CDN image URLs for responsive delivery (Unsplash). */

const WIDTHS = [320, 480, 640, 800, 1200, 1600, 2400] as const

const UNSPLASH = /^https?:\/\/([\w-]+\.)*unsplash\.com(?:[/?#]|$)/i

function isUnsplash(url: string): boolean {
  return UNSPLASH.test(url)
}

// Appelés à chaque rendu de chaque image : une analyse d'URL par largeur sans ce cache
const cache = new Map<string, string | undefined>()
const MAX_CACHED = 1000

function cached<T extends string | undefined>(key: string, compute: () => T): T {
  if (cache.has(key)) return cache.get(key) as T
  const value = compute()
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!)
  cache.set(key, value)
  return value
}

/** Force width / quality / format on an Unsplash URL. */
export function sizedImageUrl(
  src: string,
  width: number,
  quality = 75,
): string {
  if (!isUnsplash(src)) return src
  return cached(`${width}|${quality}|${src}`, () => {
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
  })
}

export function buildSrcSet(src: string, maxWidth = 1600): string | undefined {
  if (!isUnsplash(src)) return undefined
  return cached(`srcset|${maxWidth}|${src}`, () =>
    WIDTHS.filter((w) => w <= maxWidth)
      .map((w) => `${sizedImageUrl(src, w)} ${w}w`)
      .join(', '),
  )
}
