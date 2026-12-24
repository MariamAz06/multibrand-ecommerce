import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  Types,
  type Model,
  type PipelineStage,
  type QueryFilter,
} from 'mongoose';
import type { ProductSort } from '../common/enums.js';
import {
  DEFAULT_LOCALE,
  resolveLocalized,
  type Locale,
  type LocalizedString,
} from '../common/locale.js';
import {
  buildCatalogFilter,
  buildVariantMatch,
  catalogScope,
  prefixSearchFilter,
  sortSizes,
  type CatalogQuery,
} from './catalog-filter.js';
import type {
  QueryProductsDto,
  SearchProductsDto,
} from './dto/query-products.dto.js';
import { Product, type ProductDocument } from './schemas/product.schema.js';

const CARD_PROJECTION =
  'titre slug prix prixPromo images variantes brandId brandSlug brandNom genre type sousCategorie popularite noteMoyenne nbAvis createdAt';

const CARD_PROJECT_STAGE: Record<string, 1> = Object.fromEntries(
  CARD_PROJECTION.split(' ').map((field) => [field, 1]),
);

const EFFECTIVE_PRICE_EXPR = {
  $cond: [{ $gt: ['$prixPromo', 0] }, '$prixPromo', '$prix'],
};

type LeanProduct = {
  _id: Types.ObjectId;
  titre: LocalizedString;
  slug: string;
  description?: LocalizedString;
  brandId: Types.ObjectId;
  brandSlug: string;
  brandNom: LocalizedString;
  genre: string;
  type: string;
  sousCategorie?: string;
  prix: number;
  prixPromo?: number;
  images: string[];
  variantes?: unknown[];
  tags?: string[];
  trancheAge?: string;
  actif?: boolean;
  popularite?: number;
  noteMoyenne?: number;
  nbAvis?: number;
  createdAt?: Date;
};

type FacetAggregationResult = {
  total: Array<{ n: number }>;
  sousCategories: Array<{
    _id: { value: string; genre: string; type: string };
    count: number;
  }>;
  marques: Array<{ _id: string; nom: LocalizedString; count: number }>;
  tailles: Array<{ _id: string; count: number }>;
  couleurs: Array<{ _id: string; count: number }>;
  prixBounds: Array<{ min: number | null; max: number | null }>;
  promo: Array<{ n: number }>;
  inStock: Array<{ n: number }>;
  ages: Array<{ _id: string | null; count: number }>;
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async findMany(query: QueryProductsDto) {
    const lang = query.lang ?? DEFAULT_LOCALE;
    const filter = buildCatalogFilter(query);
    const limit = query.limit ?? 20;

    const items =
      query.tri === 'prix_asc' || query.tri === 'prix_desc'
        ? await this.findByEffectivePrice(
            filter,
            query.cursor,
            query.tri,
            limit,
          )
        : await this.findByIndexedField(filter, query.cursor, query.tri, limit);

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore
      ? this.encodeCursor(page[page.length - 1], query.tri)
      : null;

    return {
      items: page.map((p) => this.toCard(p, lang)),
      nextCursor,
      hasMore,
    };
  }

  private async findByIndexedField(
    filter: QueryFilter<ProductDocument>,
    cursor: string | undefined,
    tri: ProductSort,
    limit: number,
  ): Promise<LeanProduct[]> {
    this.applyCursor(filter, cursor, tri);
    const docs = await this.productModel
      .find(filter)
      .sort(this.buildSort(tri))
      .limit(limit + 1)
      .select(CARD_PROJECTION)
      .lean()
      .exec();
    return docs as LeanProduct[];
  }

  /** Tri sur le prix réellement payé (`prixPromo` si présent, sinon `prix`). */
  private async findByEffectivePrice(
    filter: QueryFilter<ProductDocument>,
    cursor: string | undefined,
    tri: 'prix_asc' | 'prix_desc',
    limit: number,
  ): Promise<LeanProduct[]> {
    const dir = tri === 'prix_asc' ? 1 : -1;
    const pipeline: PipelineStage[] = [
      { $match: filter as Record<string, unknown> },
      { $addFields: { effectivePrice: EFFECTIVE_PRICE_EXPR } },
    ];

    const parsed = this.parseCursor(cursor);
    if (parsed) {
      const cmp = tri === 'prix_asc' ? '$gt' : '$lt';
      pipeline.push({
        $match: {
          $or: [
            { effectivePrice: { [cmp]: parsed.numeric } },
            { effectivePrice: parsed.numeric, _id: { [cmp]: parsed.id } },
          ],
        },
      });
    }

    pipeline.push(
      { $sort: { effectivePrice: dir, _id: dir } },
      { $limit: limit + 1 },
      { $project: CARD_PROJECT_STAGE },
    );

    return this.productModel.aggregate<LeanProduct>(pipeline).exec();
  }

  async search(dto: SearchProductsDto) {
    const lang = dto.lang ?? DEFAULT_LOCALE;
    const filter: QueryFilter<ProductDocument> = {
      actif: true,
      brandActif: { $ne: false },
      $text: { $search: dto.q },
    };

    const limit = dto.limit ?? 20;

    // Pagination par curseur (score de pertinence + _id) : l'ordre reste stable entre les pages.
    const pipeline: PipelineStage[] = [
      { $match: filter as Record<string, unknown> },
      { $addFields: { score: { $meta: 'textScore' } } },
    ];
    const cursor = this.parseSearchCursor(dto.cursor);
    if (cursor) {
      pipeline.push({
        $match: {
          $or: [
            { score: { $lt: cursor.score } },
            { score: cursor.score, _id: { $lt: cursor.id } },
          ],
        },
      });
    }
    pipeline.push(
      { $sort: { score: -1, _id: -1 } },
      { $limit: limit + 1 },
      { $project: { ...CARD_PROJECT_STAGE, score: 1 } },
    );
    const items = await this.productModel
      .aggregate<LeanProduct & { score: number }>(pipeline)
      .exec();

    if (items.length === 0 && !dto.cursor) {
      const fallback = prefixSearchFilter(dto.q);
      if (fallback) {
        const matches = await this.productModel
          .find(fallback)
          .sort({ popularite: -1, _id: -1 })
          .limit(limit)
          .select(CARD_PROJECTION)
          .lean()
          .exec();
        return {
          items: matches.map((p) => this.toCard(p as LeanProduct, lang)),
          nextCursor: null,
          hasMore: false,
        };
      }
    }

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const last = page[page.length - 1];
    const nextCursor = hasMore ? `${last.score}_${String(last._id)}` : null;

    return {
      items: page.map((p) => this.toCard(p as LeanProduct, lang)),
      nextCursor,
      hasMore,
    };
  }

  /**
   * Facettes disjonctives : chaque groupe applique tous les filtres actifs *sauf le sien*,
   * pour permettre la sélection multiple tout en ne proposant que des combinaisons réelles.
   */
  async facets(query: QueryProductsDto) {
    const lang = query.lang ?? DEFAULT_LOCALE;
    const base: CatalogQuery = {
      genre: query.genre,
      type: query.type,
      taille: query.taille,
      couleur: query.couleur,
      marque: query.marque,
      brandSlug: query.brandSlug,
      prixMin: query.prixMin,
      prixMax: query.prixMax,
      promotion: query.promotion,
      disponible: query.disponible,
      trancheAge: query.trancheAge,
      sousCategorie: query.sousCategorie,
    };

    const variantFacet = (field: 'taille' | 'couleur') => {
      const withoutSelf: CatalogQuery =
        field === 'taille'
          ? { ...base, taille: undefined }
          : { ...base, couleur: undefined };
      const siblingVariant = buildVariantMatch({
        taille: withoutSelf.taille,
        couleur: withoutSelf.couleur,
        disponible: true,
      });
      const unwoundMatch = Object.fromEntries(
        Object.entries(siblingVariant ?? { stock: { $gt: 0 } }).map(
          ([k, v]) => [`variantes.${k}`, v],
        ),
      );
      return [
        { $match: buildCatalogFilter(withoutSelf) as Record<string, unknown> },
        { $unwind: '$variantes' },
        { $match: unwoundMatch },
        { $group: { _id: `$variantes.${field}`, ids: { $addToSet: '$_id' } } },
        { $project: { count: { $size: '$ids' } } },
      ];
    };

    const [raw] = await this.productModel
      .aggregate<FacetAggregationResult>([
        {
          $match: catalogScope({
            ...base,
            trancheAge: undefined,
          }) as Record<string, unknown>,
        },
        {
          $facet: {
            total: [
              { $match: buildCatalogFilter(base) as Record<string, unknown> },
              { $count: 'n' },
            ],
            sousCategories: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  sousCategorie: undefined,
                }) as Record<string, unknown>,
              },
              { $match: { sousCategorie: { $nin: [null, ''] } } },
              {
                $group: {
                  _id: {
                    value: '$sousCategorie',
                    genre: '$genre',
                    type: '$type',
                  },
                  count: { $sum: 1 },
                },
              },
              { $sort: { count: -1, '_id.value': 1 } },
              { $limit: 60 },
            ],
            marques: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  marque: undefined,
                  brandSlug: undefined,
                }) as Record<string, unknown>,
              },
              {
                $group: {
                  _id: '$brandSlug',
                  nom: { $first: '$brandNom' },
                  count: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
            tailles: variantFacet('taille'),
            couleurs: variantFacet('couleur'),
            prixBounds: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  prixMin: undefined,
                  prixMax: undefined,
                }) as Record<string, unknown>,
              },
              { $addFields: { effectivePrice: EFFECTIVE_PRICE_EXPR } },
              {
                $group: {
                  _id: null,
                  min: { $min: '$effectivePrice' },
                  max: { $max: '$effectivePrice' },
                },
              },
            ],
            promo: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  promotion: true,
                }) as Record<string, unknown>,
              },
              { $count: 'n' },
            ],
            inStock: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  disponible: true,
                }) as Record<string, unknown>,
              },
              { $count: 'n' },
            ],
            ages: [
              {
                $match: buildCatalogFilter({
                  ...base,
                  trancheAge: undefined,
                }) as Record<string, unknown>,
              },
              { $group: { _id: '$trancheAge', count: { $sum: 1 } } },
            ],
          } as PipelineStage.Facet['$facet'],
        },
      ])
      .exec();

    const facets: FacetAggregationResult = raw ?? {
      total: [],
      sousCategories: [],
      marques: [],
      tailles: [],
      couleurs: [],
      prixBounds: [],
      promo: [],
      inStock: [],
      ages: [],
    };

    const sizeCounts = new Map(facets.tailles.map((s) => [s._id, s.count]));
    const bounds = facets.prixBounds[0];

    return {
      total: facets.total[0]?.n ?? 0,
      sousCategories: facets.sousCategories.map((s) => ({
        ...s._id,
        count: s.count,
      })),
      marques: facets.marques
        .map((b) => ({
          value: b._id,
          label: resolveLocalized(b.nom, lang),
          count: b.count,
        }))
        .sort((a, b) => a.label.localeCompare(b.label, lang)),
      tailles: sortSizes([...sizeCounts.keys()].filter(Boolean)).map(
        (value) => ({
          value,
          count: sizeCounts.get(value) ?? 0,
        }),
      ),
      couleurs: facets.couleurs
        .filter((c) => c._id)
        .sort((a, b) => b.count - a.count || a._id.localeCompare(b._id))
        .map((c) => ({ value: c._id, count: c.count })),
      prixBounds: {
        min: bounds?.min ?? null,
        max: bounds?.max ?? null,
      },
      promoCount: facets.promo[0]?.n ?? 0,
      inStockCount: facets.inStock[0]?.n ?? 0,
      ages: facets.ages
        .filter((a): a is { _id: string; count: number } => Boolean(a._id))
        .map((a) => ({ value: a._id, count: a.count })),
      agesTotal: facets.ages.reduce((sum, a) => sum + a.count, 0),
    };
  }

  async findBySlug(slug: string, lang: Locale = DEFAULT_LOCALE) {
    const product = await this.productModel
      .findOne({ slug, actif: true, brandActif: { $ne: false } })
      .lean()
      .exec();
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: `Produit « ${slug} » introuvable`,
      });
    }
    return this.toDetail(product as LeanProduct, lang);
  }

  /** Produits par ids (ex. « récemment consultés »), ordre des ids conservé. */
  async findByIds(ids: string[], lang: Locale = DEFAULT_LOCALE) {
    const valid = [...new Set(ids)]
      .filter((id) => Types.ObjectId.isValid(id))
      .slice(0, 24);
    if (valid.length === 0) return { items: [] };
    const items = await this.productModel
      .find({ _id: { $in: valid }, actif: true, brandActif: { $ne: false } })
      .select(CARD_PROJECTION)
      .lean()
      .exec();
    const byId = new Map(items.map((p) => [String(p._id), p]));
    return {
      items: valid
        .map((id) => byId.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .map((p) => this.toCard(p as LeanProduct, lang)),
    };
  }

  /**
   * Suggestions :
   * - `similaires` : même genre + même type (priorité à la même marque)
   * - `completerLook` : même genre, autres types (chaussures, accessoires…)
   */
  async related(slug: string, lang: Locale = DEFAULT_LOCALE, limit = 8) {
    const base = await this.productModel
      .findOne({ slug, actif: true, brandActif: { $ne: false } })
      .select('_id genre type brandSlug prix')
      .lean()
      .exec();
    if (!base) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: `Produit « ${slug} » introuvable`,
      });
    }

    const similarCandidates = await this.productModel
      .find({
        actif: true,
        brandActif: { $ne: false },
        _id: { $ne: base._id },
        genre: base.genre,
        type: base.type,
      })
      .sort({ popularite: -1, _id: -1 })
      .limit(40)
      .select(CARD_PROJECTION)
      .lean()
      .exec();

    const similaires = similarCandidates
      .map((p) => ({
        p,
        score:
          (p.brandSlug === base.brandSlug ? 100 : 0) +
          (p.popularite ?? 0) -
          Math.abs((p.prix ?? 0) - base.prix) / 5000,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ p }) => this.toCard(p as LeanProduct, lang));

    const look = await this.productModel
      .find({
        actif: true,
        brandActif: { $ne: false },
        _id: { $ne: base._id },
        genre: base.genre,
        type: { $ne: base.type },
        'variantes.stock': { $gt: 0 },
      })
      .sort({ popularite: -1, _id: -1 })
      .limit(limit)
      .select(CARD_PROJECTION)
      .lean()
      .exec();

    return {
      similaires,
      completerLook: look.map((p) => this.toCard(p as LeanProduct, lang)),
    };
  }

  private toCard(product: LeanProduct, lang: Locale) {
    const variantes = (product.variantes ?? []) as Array<{
      taille: string;
      couleur: string;
      stock: number;
      sku: string;
    }>;
    const couleurs = [
      ...new Set(variantes.map((v) => v.couleur).filter(Boolean)),
    ];
    return {
      _id: String(product._id),
      titre: resolveLocalized(product.titre, lang),
      slug: product.slug,
      prix: product.prix,
      prixPromo: product.prixPromo,
      images: product.images,
      variantes,
      couleurs,
      marque: resolveLocalized(product.brandNom, lang),
      brandSlug: product.brandSlug,
      brandId: String(product.brandId),
      genre: product.genre,
      type: product.type,
      sousCategorie: product.sousCategorie,
      popularite: product.popularite ?? 0,
      noteMoyenne: product.noteMoyenne ?? 0,
      nbAvis: product.nbAvis ?? 0,
      createdAt: product.createdAt,
    };
  }

  private toDetail(product: LeanProduct, lang: Locale) {
    return {
      ...this.toCard(product, lang),
      description: resolveLocalized(product.description, lang),
      variantes: product.variantes ?? [],
      tags: product.tags ?? [],
      trancheAge: product.trancheAge,
      actif: product.actif ?? true,
    };
  }

  private buildSort(tri: ProductSort): Record<string, 1 | -1> {
    switch (tri) {
      case 'popularite':
        return { popularite: -1, _id: -1 };
      case 'nouveautes':
      default:
        return { createdAt: -1, _id: -1 };
    }
  }

  private encodeCursor(item: LeanProduct, tri: ProductSort): string {
    const id = String(item._id);
    switch (tri) {
      case 'prix_asc':
      case 'prix_desc': {
        const effective =
          item.prixPromo && item.prixPromo > 0
            ? item.prixPromo
            : (item.prix ?? 0);
        return `${effective}_${id}`;
      }
      case 'popularite':
        return `${item.popularite ?? 0}_${id}`;
      case 'nouveautes':
      default: {
        const ts = item.createdAt ? new Date(item.createdAt).getTime() : 0;
        return `${ts}_${id}`;
      }
    }
  }

  private parseSearchCursor(
    cursor: string | undefined,
  ): { score: number; id: Types.ObjectId } | null {
    const parsed = this.parseCursor(cursor);
    return parsed ? { score: parsed.numeric, id: parsed.id } : null;
  }

  private parseCursor(
    cursor: string | undefined,
  ): { numeric: number; id: Types.ObjectId } | null {
    if (!cursor) return null;
    const [rawValue, rawId] = cursor.split('_');
    if (!rawId || !Types.ObjectId.isValid(rawId)) return null;
    const numeric = Number(rawValue);
    if (!Number.isFinite(numeric)) return null;
    return { numeric, id: new Types.ObjectId(rawId) };
  }

  private applyCursor(
    filter: QueryFilter<ProductDocument>,
    cursor: string | undefined,
    tri: ProductSort,
  ) {
    const parsed = this.parseCursor(cursor);
    if (!parsed) return;

    const { numeric, id } = parsed;
    const cursorOr =
      tri === 'popularite'
        ? [
            { popularite: { $lt: numeric } },
            { popularite: numeric, _id: { $lt: id } },
          ]
        : [
            { createdAt: { $lt: new Date(numeric) } },
            { createdAt: new Date(numeric), _id: { $lt: id } },
          ];

    filter.$and = [
      ...(filter.$and ?? []),
      { $or: cursorOr } as QueryFilter<ProductDocument>,
    ];
  }
}
