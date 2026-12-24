import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { resolveLocalized } from '../common/locale.js';
import { Order, type OrderDocument } from '../orders/schemas/order.schema.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { Review, type ReviewDocument } from './schemas/review.schema.js';

export interface UpsertReviewInput {
  note: number;
  titre?: string;
  commentaire: string;
}

export const REVIEW_SORTS = ['recent', 'top'] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];

/**
 * Pagination par curseur. « top » trie par note puis par _id : le curseur
 * encode les deux (`note_id`) pour rester stable entre les pages.
 */
export function reviewCursorFilter(
  sort: ReviewSort,
  cursor?: string,
): Record<string, unknown> | null {
  if (!cursor) return null;
  if (sort === 'recent') {
    return Types.ObjectId.isValid(cursor)
      ? { _id: { $lt: new Types.ObjectId(cursor) } }
      : null;
  }
  const [noteRaw, id] = cursor.split('_');
  const note = Number(noteRaw);
  if (!Number.isInteger(note) || !id || !Types.ObjectId.isValid(id)) return null;
  const _id = new Types.ObjectId(id);
  return { $or: [{ note: { $lt: note } }, { note, _id: { $lt: _id } }] };
}

export function reviewNextCursor(
  sort: ReviewSort,
  last: { _id: unknown; note: number },
): string {
  return sort === 'top' ? `${last.note}_${String(last._id)}` : String(last._id);
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private readonly reviewModel: Model<ReviewDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
  ) {}

  private async findProduct(slug: string) {
    const product = await this.productModel
      .findOne({ slug, actif: true })
      .select('_id slug titre')
      .lean()
      .exec();
    if (!product) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    return product;
  }

  async list(
    slug: string,
    cursor?: string,
    limit = 10,
    sort: ReviewSort = 'recent',
  ) {
    const product = await this.findProduct(slug);
    const filter: Record<string, unknown> = {
      productId: product._id,
      visible: true,
      ...reviewCursorFilter(sort, cursor),
    };

    const [items, summary] = await Promise.all([
      this.reviewModel
        .find(filter)
        .sort(sort === 'top' ? { note: -1, _id: -1 } : { _id: -1 })
        .limit(limit + 1)
        .lean()
        .exec(),
      this.summary(product._id),
    ]);

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    return {
      summary,
      items: page.map((r) => ({
        _id: String(r._id),
        auteur: r.auteur,
        note: r.note,
        titre: r.titre ?? null,
        commentaire: r.commentaire,
        verifie: r.verifie,
        createdAt: (r as { createdAt?: Date }).createdAt,
      })),
      nextCursor: hasMore ? reviewNextCursor(sort, page[page.length - 1]) : null,
      hasMore,
    };
  }

  async summary(productId: Types.ObjectId) {
    const agg = await this.reviewModel
      .aggregate<{ _id: number; n: number; v: number }>([
        { $match: { productId, visible: true } },
        {
          $group: {
            _id: '$note',
            n: { $sum: 1 },
            v: { $sum: { $cond: ['$verifie', 1, 0] } },
          },
        },
      ])
      .exec();
    const distribution: Record<string, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0;
    let sum = 0;
    let verifies = 0;
    for (const row of agg) {
      distribution[String(row._id)] = row.n;
      total += row.n;
      sum += row._id * row.n;
      verifies += row.v;
    }
    return {
      moyenne: total > 0 ? Math.round((sum / total) * 10) / 10 : 0,
      total,
      verifies,
      distribution,
    };
  }

  /** Avis de l'utilisateur courant (pour préremplir le formulaire). */
  async mine(slug: string, userId: string) {
    const product = await this.findProduct(slug);
    const review = await this.reviewModel
      .findOne({ productId: product._id, userId: new Types.ObjectId(userId) })
      .lean()
      .exec();
    const verifie = await this.hasDelivered(userId, slug, product._id);
    return {
      review: review
        ? {
            _id: String(review._id),
            note: review.note,
            titre: review.titre ?? null,
            commentaire: review.commentaire,
            visible: review.visible,
          }
        : null,
      peutVerifier: verifie,
    };
  }

  async upsert(slug: string, user: UserDocument, input: UpsertReviewInput) {
    const product = await this.findProduct(slug);
    const verifie = await this.hasDelivered(
      String(user._id),
      slug,
      product._id,
    );
    const auteur = this.displayName(user.nom);
    const titre = input.titre?.trim();

    await this.reviewModel
      .updateOne(
        { productId: product._id, userId: user._id },
        {
          $set: {
            productSlug: product.slug,
            productTitre: resolveLocalized(product.titre, 'fr'),
            auteur,
            note: input.note,
            commentaire: input.commentaire.trim(),
            verifie,
            ...(titre ? { titre } : {}),
          },
          ...(titre ? {} : { $unset: { titre: 1 } }),
          $setOnInsert: { visible: true },
        },
        { upsert: true },
      )
      .exec();

    await this.refreshProductRating(product._id);
    return this.list(slug);
  }

  async removeOwn(slug: string, userId: string) {
    const product = await this.findProduct(slug);
    await this.reviewModel
      .deleteOne({ productId: product._id, userId: new Types.ObjectId(userId) })
      .exec();
    await this.refreshProductRating(product._id);
    return this.list(slug);
  }

  /* --------------------------- Admin ------------------------------- */

  async adminList(opts: { visible?: boolean; limit?: number } = {}) {
    const filter: Record<string, unknown> = {};
    if (opts.visible !== undefined) filter.visible = opts.visible;
    const items = await this.reviewModel
      .find(filter)
      .sort({ _id: -1 })
      .limit(Math.min(opts.limit ?? 100, 500))
      .lean()
      .exec();
    return items.map((r) => ({
      _id: String(r._id),
      productSlug: r.productSlug,
      productTitre: r.productTitre ?? r.productSlug,
      auteur: r.auteur,
      note: r.note,
      titre: r.titre ?? null,
      commentaire: r.commentaire,
      verifie: r.verifie,
      visible: r.visible,
      createdAt: (r as { createdAt?: Date }).createdAt,
    }));
  }

  async adminSetVisible(id: string, visible: boolean) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND' });
    }
    const review = await this.reviewModel
      .findByIdAndUpdate(id, { $set: { visible } }, { returnDocument: 'after' })
      .lean()
      .exec();
    if (!review) throw new NotFoundException({ code: 'REVIEW_NOT_FOUND' });
    await this.refreshProductRating(review.productId);
    return { _id: String(review._id), visible: review.visible };
  }

  async adminRemove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND' });
    }
    const review = await this.reviewModel.findByIdAndDelete(id).lean().exec();
    if (!review) throw new NotFoundException({ code: 'REVIEW_NOT_FOUND' });
    await this.refreshProductRating(review.productId);
    return { ok: true };
  }

  async removeForProduct(productId: string) {
    await this.reviewModel
      .deleteMany({ productId: new Types.ObjectId(productId) })
      .exec();
  }

  /* --------------------------- Helpers ----------------------------- */

  private async refreshProductRating(productId: Types.ObjectId) {
    const { moyenne, total } = await this.summary(productId);
    await this.productModel
      .updateOne(
        { _id: productId },
        { $set: { noteMoyenne: moyenne, nbAvis: total } },
      )
      .exec();
  }

  /** Achat vérifié : par id produit (robuste à un changement de slug), ou par slug pour les anciennes commandes. */
  private async hasDelivered(
    userId: string,
    slug: string,
    productId?: Types.ObjectId,
  ) {
    const exists = await this.orderModel.exists({
      userId: new Types.ObjectId(userId),
      statut: 'livree',
      $or: [
        { 'items.slug': slug },
        ...(productId ? [{ 'items.productId': productId }] : []),
      ],
    });
    return Boolean(exists);
  }

  /** « Sarra Ben Ali » → « Sarra B. » */
  private displayName(nom: string): string {
    const parts = nom.trim().split(/\s+/);
    if (parts.length < 2) return parts[0] ?? 'Client';
    return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ''}.`;
  }
}
