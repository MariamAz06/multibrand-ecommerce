/** Normalise un numéro tunisien vers `+216XXXXXXXX` (identique au frontend). */
export function normalizeTunisianPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Dans une query string non encodée, `+216...` arrive sous la forme ` 216...`
  const digits = trimmed.replace(/[^\d+]/g, '');
  let local = digits;
  if (local.startsWith('+216')) local = local.slice(4);
  else if (local.startsWith('00216')) local = local.slice(5);
  else if (local.startsWith('216') && local.length === 11) local = local.slice(3);

  if (/^[24579]\d{7}$/.test(local)) {
    return `+216${local}`;
  }
  return trimmed;
}
