import type { QueryProductsDto } from './dto/query-products.dto.js';
import {
  buildCatalogFilter,
  parseList,
  prefixSearchFilter,
  sortSizes,
} from './catalog-filter.js';

const query = (q: Partial<QueryProductsDto>) =>
  ({ tri: 'nouveautes', limit: 20, ...q }) as QueryProductsDto;

describe('parseList', () => {
  it('découpe, nettoie et dédoublonne', () => {
    expect(parseList(' S, M,,S ,L')).toEqual(['S', 'M', 'L']);
    expect(parseList(undefined)).toEqual([]);
    expect(parseList('')).toEqual([]);
  });

  it('plafonne le nombre de valeurs', () => {
    expect(parseList('a,b,c,d', 2)).toEqual(['a', 'b']);
  });
});

describe('buildCatalogFilter', () => {
  it('garde une égalité simple pour une seule valeur', () => {
    expect(
      buildCatalogFilter(
        query({ genre: 'femme', type: 'vetements', marque: 'Zara' }),
      ),
    ).toEqual({
      actif: true,
      brandActif: { $ne: false },
      genre: 'femme',
      type: 'vetements',
      brandSlug: 'zara',
    });
  });

  it('utilise $in pour plusieurs marques ou sous-catégories', () => {
    expect(
      buildCatalogFilter(
        query({ marque: 'zara,mango', sousCategorie: 'robes,jupes' }),
      ),
    ).toEqual({
      actif: true,
      brandActif: { $ne: false },
      brandSlug: { $in: ['zara', 'mango'] },
      sousCategorie: { $in: ['robes', 'jupes'] },
    });
  });

  it('exige taille, couleur et stock sur la même variante', () => {
    expect(
      buildCatalogFilter(
        query({ taille: 'S,M', couleur: 'Noir', disponible: true }),
      ).variantes,
    ).toEqual({
      $elemMatch: {
        taille: { $in: ['S', 'M'] },
        couleur: 'Noir',
        stock: { $gt: 0 },
      },
    });
  });

  it('exige du stock disponible dès qu’une taille ou couleur est filtrée', () => {
    expect(buildCatalogFilter(query({ taille: 'M' })).variantes).toEqual({
      $elemMatch: {
        taille: 'M',
        stock: { $gt: 0 },
      },
    });
  });

  it('filtre sur le prix effectif (prixPromo prioritaire sur prix)', () => {
    const f = buildCatalogFilter(query({ prixMin: 50_000, prixMax: 100_000 }));
    expect(f.$and).toEqual([
      {
        $or: [
          { prixPromo: { $gt: 0, $gte: 50_000, $lte: 100_000 } },
          {
            $and: [
              {
                $or: [
                  { prixPromo: { $exists: false } },
                  { prixPromo: null },
                  { prixPromo: { $lte: 0 } },
                ],
              },
              { prix: { $gte: 50_000, $lte: 100_000 } },
            ],
          },
        ],
      },
    ]);
  });

  it('filtre les promotions', () => {
    expect(buildCatalogFilter(query({ promotion: true })).prixPromo).toEqual({
      $exists: true,
      $gt: 0,
    });
  });
});

describe('sortSizes', () => {
  it('ordonne lettres, âges puis pointures', () => {
    expect(
      sortSizes(['XL', '40', 'S', '6A', 'Unique', '38', 'XS', '2A', 'M']),
    ).toEqual(['XS', 'S', 'M', 'XL', '2A', '6A', '38', '40', 'Unique']);
  });
});

describe('prefixSearchFilter', () => {
  it('cherche chaque mot en début de mot, caractères spéciaux échappés', () => {
    const filter = prefixSearchFilter('chem (lin') as {
      $and: Array<{ $or: Array<Record<string, RegExp>> }>;
    };
    expect(filter.$and).toHaveLength(2);
    const pattern = filter.$and[1].$or[0]['titre.fr'];
    expect(pattern.test('Chemise (lin) blanche')).toBe(true);
    expect(filter.$and[0].$or[0]['titre.fr'].test('Chemise lin')).toBe(true);
    expect(filter.$and[0].$or[0]['titre.fr'].test('Échemise')).toBe(false);
  });

  it('ignore les requêtes trop courtes', () => {
    expect(prefixSearchFilter('a')).toBeNull();
  });
});
