const NEW_WINDOW_MS = 1000 * 60 * 60 * 24 * 60 // 60 days

export function isNewProduct(createdAt?: string | Date | null): boolean {
  if (!createdAt) return false
  const ts = new Date(createdAt).getTime()
  if (Number.isNaN(ts)) return false
  return Date.now() - ts < NEW_WINDOW_MS
}
