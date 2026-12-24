const RECENT_KEY = 'pourl_search_recent'
export const MAX_RECENT_SEARCHES = 6

function write(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch {
    /* stockage plein ou désactivé : l'historique reste en mémoire pour la session */
  }
}

export function readRecentSearches(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown
    return Array.isArray(parsed)
      ? parsed
          .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
          .slice(0, MAX_RECENT_SEARCHES)
      : []
  } catch {
    return []
  }
}

/** Ajoute en tête ; une même recherche à la casse près n'apparaît qu'une fois. */
export function addRecentSearch(query: string): string[] {
  const trimmed = query.trim().replace(/\s+/g, ' ')
  if (trimmed.length < 2) return readRecentSearches()
  const lower = trimmed.toLocaleLowerCase()
  const next = [
    trimmed,
    ...readRecentSearches().filter((r) => r.toLocaleLowerCase() !== lower),
  ].slice(0, MAX_RECENT_SEARCHES)
  write(next)
  return next
}

export function removeRecentSearch(query: string): string[] {
  const next = readRecentSearches().filter((r) => r !== query)
  write(next)
  return next
}

export function clearRecentSearches(): string[] {
  write([])
  return []
}
