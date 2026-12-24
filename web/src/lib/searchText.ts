/**
 * Comparaison tolérante pour la recherche : casse, accents, voyelles courtes
 * arabes et variantes d'alef ignorées (« Vetements » trouve « Vêtements »).
 */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ـ/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * 0 = pas de correspondance. Sinon, plus c'est haut mieux c'est :
 * 3 le libellé commence par la requête, 2 chaque mot commence un mot du libellé,
 * 1 la requête apparaît telle quelle au milieu d'un mot.
 */
export function matchScore(label: string, query: string): number {
  const q = normalizeText(query)
  if (!q) return 0
  const text = normalizeText(label)
  if (text.startsWith(q)) return 3
  const words = text.split(' ')
  if (q.split(' ').every((part) => words.some((w) => w.startsWith(part)))) return 2
  return text.includes(q) ? 1 : 0
}

/** Meilleur score parmi plusieurs libellés (nom traduit, slug, synonymes…). */
export function bestMatchScore(labels: string[], query: string): number {
  return labels.reduce((best, label) => Math.max(best, matchScore(label, query)), 0)
}
