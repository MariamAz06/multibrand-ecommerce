const TZ = 'Africa/Tunis';
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Jour calendaire `AAAAMMJJ` en heure de Tunis, indépendant du fuseau du serveur (Render = UTC). */
export function tunisDay(now = new Date()): string {
  return dayFormat.format(now).replaceAll('-', '');
}
