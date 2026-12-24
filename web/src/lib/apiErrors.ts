import type { TFunction } from 'i18next'

/** Erreur HTTP de l'API : `code` vient du corps `{ error: { code, message } }` */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | undefined

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** Codes métier renvoyés par l'API et traduits côté client */
export const KNOWN_API_ERROR_CODES = [
  'OUT_OF_STOCK',
  'COUPON_INVALID',
  'COUPON_EXPIRED',
  'COUPON_EXHAUSTED',
  'COUPON_MIN',
  'LOYALTY_INSUFFICIENT',
] as const

export type KnownApiErrorCode = (typeof KNOWN_API_ERROR_CODES)[number]

export function apiErrorCode(err: unknown): KnownApiErrorCode | 'NETWORK' | null {
  if (err instanceof ApiError) {
    return (KNOWN_API_ERROR_CODES as readonly string[]).includes(err.code ?? '')
      ? (err.code as KnownApiErrorCode)
      : null
  }
  // fetch rejette avec un TypeError quand le réseau ou le serveur est injoignable
  if (err instanceof TypeError) return 'NETWORK'
  return null
}

export function isCouponError(err: unknown): boolean {
  return apiErrorCode(err)?.startsWith('COUPON_') ?? false
}

/** Back-office : le message du serveur (validation, conflit…) est utile à l'admin ; réseau traduit. */
export function adminErrorMessage(err: unknown, t: TFunction): string {
  if (apiErrorCode(err) === 'NETWORK') return t('apiErrors.NETWORK')
  return err instanceof Error && err.message ? err.message : t('auth.error')
}

/** Message traduit pour une erreur API, ou `fallbackKey` si le code est inconnu */
export function apiErrorMessage(err: unknown, t: TFunction, fallbackKey: string): string {
  const code = apiErrorCode(err)
  return t(code ? `apiErrors.${code}` : fallbackKey)
}
