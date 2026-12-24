/**
 * Prix unitaire effectif (en millimes) : le prix promo ne s'applique que s'il est strictement positif.
 * (`prixPromo ?? prix` considérait à tort un promo à 0 comme un produit gratuit.)
 */
export function effectivePrice(p: { prix: number; prixPromo?: number | null }): number {
  return p.prixPromo != null && p.prixPromo > 0 ? p.prixPromo : p.prix;
}
