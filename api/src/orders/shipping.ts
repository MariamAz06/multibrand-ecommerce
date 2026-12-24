/** Frais de livraison en millimes */
export const SHIPPING_FLAT = 7000;
export const SHIPPING_FREE_THRESHOLD = 200_000;

/** Surcharge par gouvernorat (millimes) — Grand Tunis = flat, sud = +3 TND */
const ZONE_SURCHARGE: Record<string, number> = {
  Tunis: 0,
  Ariana: 0,
  'Ben Arous': 0,
  Manouba: 0,
  Nabeul: 1000,
  Zaghouan: 1000,
  Bizerte: 1500,
  Sousse: 2000,
  Monastir: 2000,
  Mahdia: 2500,
  Sfax: 2500,
  Gabès: 3000,
  Médenine: 3500,
  Tataouine: 4000,
  Tozeur: 3500,
  Kébili: 3500,
  Gafsa: 3000,
  Kasserine: 3000,
  'Sidi Bouzid': 3000,
  Kairouan: 2500,
  Siliana: 2500,
  Béja: 2000,
  Jendouba: 2500,
  Kef: 2500,
};

export const GOVERNORATES = Object.keys(ZONE_SURCHARGE);

export function calcShipping(
  sousTotal: number,
  gouvernorat?: string,
): number {
  if (sousTotal >= SHIPPING_FREE_THRESHOLD) return 0;
  const surcharge = gouvernorat
    ? (ZONE_SURCHARGE[gouvernorat] ?? 2000)
    : 0;
  return SHIPPING_FLAT + surcharge;
}
