/** Numéros tunisiens : indicatif +216 (ou 00216) facultatif, puis 8 chiffres sans 0/1 initial */
const TN_PHONE = /^(?:\+216|00216|216)?([2-9]\d{7})$/

/** Renvoie le numéro au format `+216XXXXXXXX`, ou `null` s'il n'est pas tunisien valide */
export function normalizeTunisianPhone(input: string): string | null {
  const compact = input.replace(/[\s.\-()]/g, '')
  const match = TN_PHONE.exec(compact)
  return match ? `+216${match[1]}` : null
}

/** `+21620123456` → `+216 20 123 456` */
export function formatTunisianPhone(input: string): string {
  const normalized = normalizeTunisianPhone(input)
  if (!normalized) return input
  const d = normalized.slice(4)
  return `+216 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`
}
