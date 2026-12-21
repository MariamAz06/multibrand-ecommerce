/** Valeurs partagées catalogue (alignées CDC) */
export const GENRES = ['femme', 'homme', 'enfant'] as const;
export type Genre = (typeof GENRES)[number];

export const PRODUCT_TYPES = [
  'vetements',
  'chaussures',
  'accessoires',
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const TRANCHES_AGE = ['0-2', '3-6', '7-12'] as const;
export type TrancheAge = (typeof TRANCHES_AGE)[number];

export const PRODUCT_SORTS = [
  'nouveautes',
  'prix_asc',
  'prix_desc',
  'popularite',
] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];
