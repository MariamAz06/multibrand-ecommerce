import type { QueryFilter } from 'mongoose';
import type { QueryProductsDto } from './dto/query-products.dto.js';
import type { ProductDocument } from './schemas/product.schema.js';

export const MAX_LIST_VALUES = 20;

/** `"S, M,,S"` → `['S', 'M']` : valeurs séparées par des virgules, dédoublonnées. */
export function parseList(
  value: string | undefined,
  max = MAX_LIST_VALUES,
): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  for (const part of value.split(',')) {
    const trimmed = part.trim();
    if (trimmed) seen.add(trimmed);
    if (seen.size >= max) break;
  }
  return [...seen];
}

function oneOrMany(values: string[]) {
  return values.length === 1 ? values[0] : { $in: values };
}

/** Périmètre du rayon (genre, type, tranche d'âge) : sert aussi de base aux facettes. */
export function catalogScope(
  query: Pick<QueryProductsDto, 'genre' | 'type' | 'trancheAge'>,
): QueryFilter<ProductDocument> {
  const filter: QueryFilter<ProductDocument> = {
    actif: true,
    // Produits d'une marque désactivée : masqués partout (comme la page marque)
    brandActif: { $ne: false },
  };
  if (query.genre) filter.genre = query.genre;
  if (query.type) filter.type = query.type;
  if (query.trancheAge) filter.trancheAge = query.trancheAge;
  return filter;
}

/** Condition sur une variante : toute sélection de taille/couleur/stock exige du stock disponible. */
export function buildVariantMatch(
  query: Pick<QueryProductsDto, 'taille' | 'couleur' | 'disponible'>,
): Record<string, unknown> | null {
  const tailles = parseList(query.taille);
  const couleurs = parseList(query.couleur);
  if (!tailles.length && !couleurs.length && query.disponible !== true) {
    return null;
  }
  const variant: Record<string, unknown> = { stock: { $gt: 0 } };
  if (tailles.length) variant.taille = oneOrMany(tailles);
  if (couleurs.length) variant.couleur = oneOrMany(couleurs);
  return variant;
}

/** Filtre sur le prix affiché (`prixPromo` s'il est > 0, sinon `prix`). */
export function buildEffectivePriceFilter(
  prixMin?: number,
  prixMax?: number,
): QueryFilter<ProductDocument> | null {
  if (prixMin === undefined && prixMax === undefined) return null;
  const range: Record<string, number> = {};
  if (prixMin !== undefined) range.$gte = prixMin;
  if (prixMax !== undefined) range.$lte = prixMax;
  return {
    $or: [
      { prixPromo: { $gt: 0, ...range } },
      {
        $and: [
          {
            $or: [
              { prixPromo: { $exists: false } },
              { prixPromo: null },
              { prixPromo: { $lte: 0 } },
            ],
          },
          { prix: range },
        ],
      },
    ],
  } as QueryFilter<ProductDocument>;
}

export type CatalogQuery = Partial<
  Pick<
    QueryProductsDto,
    | 'genre'
    | 'type'
    | 'taille'
    | 'couleur'
    | 'marque'
    | 'brandSlug'
    | 'prixMin'
    | 'prixMax'
    | 'promotion'
    | 'disponible'
    | 'trancheAge'
    | 'sousCategorie'
  >
>;

export function buildCatalogFilter(
  query: CatalogQuery,
): QueryFilter<ProductDocument> {
  const filter = catalogScope(query);

  const brands = parseList(query.brandSlug || query.marque).map((b) =>
    b.toLowerCase(),
  );
  if (brands.length) filter.brandSlug = oneOrMany(brands);

  const sous = parseList(query.sousCategorie).map((s) => s.toLowerCase());
  if (sous.length) filter.sousCategorie = oneOrMany(sous);

  const priceFilter = buildEffectivePriceFilter(query.prixMin, query.prixMax);
  if (priceFilter) {
    filter.$and = [...(filter.$and ?? []), priceFilter];
  }

  if (query.promotion === true) {
    filter.prixPromo = { $exists: true, $gt: 0 };
  }

  // Une même variante doit porter la taille, la couleur et un stock > 0
  const variant = buildVariantMatch(query);
  if (variant) {
    filter.variantes = { $elemMatch: variant };
  }

  return filter;
}

const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function sizeRank(size: string): [number, number, string] {
  const upper = size.toUpperCase();
  const letter = LETTER_SIZES.indexOf(upper);
  if (letter !== -1) return [0, letter, upper];
  const age = /^(\d+)\s*(A|ANS|M|MOIS|Y)$/i.exec(size);
  if (age) {
    const months = /^m/i.test(age[2]) ? Number(age[1]) : Number(age[1]) * 12;
    return [1, months, upper];
  }
  const numeric = Number(size.replace(',', '.'));
  if (Number.isFinite(numeric)) return [2, numeric, upper];
  return [3, 0, upper];
}

/** Ordre d'affichage naturel : XS…XXL, puis âges, puis pointures, puis le reste. */
export function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const [ga, va, sa] = sizeRank(a);
    const [gb, vb, sb] = sizeRank(b);
    return ga - gb || va - vb || sa.localeCompare(sb);
  });
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Recherche de secours quand l'index texte ne trouve rien (mot tapé partiellement,
 * arabe absent de l'index) : chaque mot doit apparaître en début de mot quelque part.
 */
export function prefixSearchFilter(
  q: string,
): QueryFilter<ProductDocument> | null {
  const words = q
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 5);
  if (!words.length) return null;
  const fields = [
    'titre.fr',
    'titre.en',
    'titre.ar',
    'brandNom.fr',
    'brandNom.en',
    'brandNom.ar',
    'brandSlug',
    'sousCategorie',
    'tags',
  ];
  return {
    actif: true,
    brandActif: { $ne: false },
    $and: words.map((word) => {
      const pattern = new RegExp(`(^|[\\s'’-])${escapeRegex(word)}`, 'i');
      return { $or: fields.map((field) => ({ [field]: pattern })) };
    }),
  };
}
