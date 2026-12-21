import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model, type QueryFilter } from 'mongoose';
import type { ProductSort } from '../common/enums.js';
import {
  DEFAULT_LOCALE,
  resolveLocalized,
  type Locale,
  type LocalizedString,
} from '../common/locale.js';
import type { QueryProductsDto, SearchProductsDto } from './dto/query-products.dto.js';
import { Product, type ProductDocument } from './schemas/product.schema.js';

const CARD_PROJECTION =
  'titre slug prix prixPromo images variantes brandId brandSlug brandNom genre type sousCategorie popularite noteMoyenne nbAvis createdAt';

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

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async findMany(query: QueryProductsDto) {
    const lang = query.lang ?? DEFAULT_LOCALE;
    const filter = this.buildFilter(query);
    const sort = this.buildSort(query.tri);
    const limit = query.limit ?? 20;

    this.applyCursor(filter, query.cursor, query.tri);

    const items = await this.productModel
      .find(filter)
      .sort(sort)
      .limit(limit + 1)
      .select(CARD_PROJECTION)
      .lean()
      .exec();

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore
      ? this.encodeCursor(page[page.length - 1] as LeanProduct, query.tri)
      : null;

    return {
      items: page.map((p) => this.toCard(p as LeanProduct, lang)),
      nextCursor,
      hasMore,
    };
  }

  async search(dto: SearchProductsDto) {
    const lang = dto.lang ?? DEFAULT_LOCALE;
    const filter: QueryFilter<ProductDocument> = {
      actif: true,
      $text: { $search: dto.q },
    };

    if (dto.cursor && Types.ObjectId.isValid(dto.cursor)) {
      filter._id = { $lt: new Types.ObjectId(dto.cursor) };
    }

    const limit = dto.limit ?? 20;
    const items = await this.productModel
      .find(filter)
      .sort({ score: { $meta: 'textScore' }, _id: -1 })
      .limit(limit + 1)
      .select(CARD_PROJECTION)
      .lean()
      .exec();

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? String(page[page.length - 1]._id) : null;

    return {
      items: page.map((p) => this.toCard(p as LeanProduct, lang)),
      nextCursor,
      hasMore,
    };
  }

  async findBySlug(slug: string, lang: Locale = DEFAULT_LOCALE) {
    const product = await this.productModel
      .findOne({ slug, actif: true })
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
      .find({ _id: { $in: valid }, actif: true })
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
      .findOne({ slug, actif: true })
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

  private buildFilter(query: QueryProductsDto): QueryFilter<ProductDocument> {
    const filter: QueryFilter<ProductDocument> = { actif: true };

    if (query.genre) filter.genre = query.genre;
    if (query.type) filter.type = query.type;

    const brandSlug = query.brandSlug || query.marque;
    if (brandSlug) filter.brandSlug = brandSlug.toLowerCase();

    if (query.sousCategorie) filter.sousCategorie = query.sousCategorie;
    if (query.trancheAge) filter.trancheAge = query.trancheAge;

    if (query.prixMin !== undefined || query.prixMax !== undefined) {
      filter.prix = {};
      if (query.prixMin !== undefined) filter.prix.$gte = query.prixMin;
      if (query.prixMax !== undefined) filter.prix.$lte = query.prixMax;
    }

    if (query.promotion === true) {
      filter.prixPromo = { $exists: true, $gt: 0 };
    }

    if (query.taille || query.couleur || query.disponible === true) {
      const variant: Record<string, unknown> = {};
      if (query.taille) variant.taille = query.taille;
      if (query.couleur) variant.couleur = query.couleur;
      if (query.disponible === true) variant.stock = { $gt: 0 };
      filter.variantes = { $elemMatch: variant };
    }

    return filter;
  }

  private buildSort(tri: ProductSort): Record<string, 1 | -1> {
    switch (tri) {
      case 'prix_asc':
        return { prix: 1, _id: 1 };
      case 'prix_desc':
        return { prix: -1, _id: -1 };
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
      case 'prix_desc':
        return `${item.prix ?? 0}_${id}`;
      case 'popularite':
        return `${item.popularite ?? 0}_${id}`;
      case 'nouveautes':
      default: {
        const ts = item.createdAt ? new Date(item.createdAt).getTime() : 0;
        return `${ts}_${id}`;
      }
    }
  }

  private applyCursor(
    filter: QueryFilter<ProductDocument>,
    cursor: string | undefined,
    tri: ProductSort,
  ) {
    if (!cursor) return;

    const [rawValue, rawId] = cursor.split('_');
    if (!rawId || !Types.ObjectId.isValid(rawId)) return;

    const id = new Types.ObjectId(rawId);
    const numeric = Number(rawValue);

    switch (tri) {
      case 'prix_asc':
        filter.$or = [
          { prix: { $gt: numeric } },
          { prix: numeric, _id: { $gt: id } },
        ];
        break;
      case 'prix_desc':
        filter.$or = [
          { prix: { $lt: numeric } },
          { prix: numeric, _id: { $lt: id } },
        ];
        break;
      case 'popularite':
        filter.$or = [
          { popularite: { $lt: numeric } },
          { popularite: numeric, _id: { $lt: id } },
        ];
        break;
      case 'nouveautes':
      default:
        filter.$or = [
          { createdAt: { $lt: new Date(numeric) } },
          { createdAt: new Date(numeric), _id: { $lt: id } },
        ];
        break;
    }
  }
}
