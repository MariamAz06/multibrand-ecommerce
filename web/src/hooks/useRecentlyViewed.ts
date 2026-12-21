const KEY = 'pourl_recently_viewed'
const MAX = 12

export function getRecentlyViewed(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

/** Mémorise un produit consulté (le plus récent en premier, sans doublon). */
export function recordRecentlyViewed(productId: string) {
  try {
    const next = [productId, ...getRecentlyViewed().filter((id) => id !== productId)]
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)))
  } catch {
    /* stockage indisponible (navigation privée…) */
  }
}
