/** Un prix promo n'est valide que strictement positif (aligné sur l'API : `effectivePrice`). */
export function isOnPromo(p: { prix: number; prixPromo?: number | null }): boolean {
  return p.prixPromo != null && p.prixPromo > 0 && p.prixPromo < p.prix
}

/** Prix réellement payé, en millimes. */
export function effectivePrice(p: { prix: number; prixPromo?: number | null }): number {
  return isOnPromo(p) ? (p.prixPromo as number) : p.prix
}
