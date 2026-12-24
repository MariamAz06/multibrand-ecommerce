import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { parseLocale, resolveLocalized } from '../common/locale.js';
import { MailService } from '../mail/mail.service.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import {
  StockSubscription,
  type StockSubscriptionDocument,
} from './schemas/stock-subscription.schema.js';

export const DEFAULT_LOW_STOCK_THRESHOLD = 3;

@Injectable()
export class StockAlertsService {
  constructor(
    @InjectModel(StockSubscription.name)
    private readonly subModel: Model<StockSubscriptionDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    private readonly mail: MailService,
  ) {}

  async subscribe(
    slug: string,
    variantSku: string,
    email: string,
    lang?: string,
    userId?: string,
  ) {
    const product = await this.productModel
      .findOne({ slug, actif: true })
      .select('_id variantes')
      .lean()
      .exec();
    if (!product) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    const variant = product.variantes.find((v) => v.sku === variantSku);
    if (!variant) throw new NotFoundException({ code: 'VARIANT_NOT_FOUND' });

    await this.subModel
      .updateOne(
        {
          productId: product._id,
          variantSku,
          email: email.toLowerCase().trim(),
        },
        {
          $set: {
            lang: parseLocale(lang),
            ...(userId ? { userId: new Types.ObjectId(userId) } : {}),
          },
          $unset: { notifiedAt: '' },
        },
        { upsert: true },
      )
      .exec();
    return { ok: true, alreadyInStock: variant.stock > 0 };
  }

  /** Envoie les emails « de retour en stock » pour les SKUs qui viennent de repasser > 0. */
  async notifyRestocked(productId: Types.ObjectId | string, skus: string[]) {
    if (skus.length === 0) return 0;
    const pid =
      typeof productId === 'string' ? new Types.ObjectId(productId) : productId;
    const subs = await this.subModel
      .find({ productId: pid, variantSku: { $in: skus }, notifiedAt: null })
      .lean()
      .exec();
    if (subs.length === 0) return 0;

    const product = await this.productModel.findById(pid).lean().exec();
    if (!product || !product.actif) return 0;

    let sent = 0;
    for (const sub of subs) {
      const variant = product.variantes.find((v) => v.sku === sub.variantSku);
      if (!variant || variant.stock <= 0) continue;
      const lang = parseLocale(sub.lang);
      const ok = await this.mail.sendTemplate('back_in_stock', sub.email, lang, {
        titre: resolveLocalized(product.titre, lang),
        variante: `${variant.taille} / ${variant.couleur}`,
        url: `${this.mail.clientUrl}/${lang}/${product.genre}/${product.type}/${product.slug}`,
      });
      if (ok) {
        await this.subModel
          .updateOne({ _id: sub._id }, { $set: { notifiedAt: new Date() } })
          .exec();
        sent += 1;
      }
    }
    return sent;
  }

  /** Vue admin : variantes en rupture / stock bas + nb d'abonnés en attente. */
  async adminOverview(threshold = DEFAULT_LOW_STOCK_THRESHOLD) {
    const products = await this.productModel
      .find({ actif: true, 'variantes.stock': { $lte: threshold } })
      .select('titre slug brandNom variantes images')
      .lean()
      .exec();

    const waiting = await this.subModel
      .aggregate<{ _id: { p: Types.ObjectId; s: string }; n: number }>([
        { $match: { notifiedAt: null } },
        { $group: { _id: { p: '$productId', s: '$variantSku' }, n: { $sum: 1 } } },
      ])
      .exec();
    const waitingMap = new Map(
      waiting.map((w) => [`${String(w._id.p)}:${w._id.s}`, w.n]),
    );

    const items: Array<{
      productId: string;
      slug: string;
      titre: string;
      marque: string;
      image?: string;
      sku: string;
      taille: string;
      couleur: string;
      stock: number;
      abonnes: number;
      niveau: 'rupture' | 'bas';
    }> = [];

    for (const p of products) {
      for (const v of p.variantes) {
        if (v.stock > threshold) continue;
        items.push({
          productId: String(p._id),
          slug: p.slug,
          titre: resolveLocalized(p.titre, 'fr'),
          marque: resolveLocalized(p.brandNom, 'fr'),
          image: p.images?.[0],
          sku: v.sku,
          taille: v.taille,
          couleur: v.couleur,
          stock: v.stock,
          abonnes: waitingMap.get(`${String(p._id)}:${v.sku}`) ?? 0,
          niveau: v.stock <= 0 ? 'rupture' : 'bas',
        });
      }
    }
    items.sort((a, b) => a.stock - b.stock || b.abonnes - a.abonnes);

    return {
      seuil: threshold,
      ruptures: items.filter((i) => i.niveau === 'rupture').length,
      stockBas: items.filter((i) => i.niveau === 'bas').length,
      // Uniquement les abonnés des variantes affichées (produits actifs, stock sous le seuil)
      abonnesEnAttente: items.reduce((acc, i) => acc + i.abonnes, 0),
      items,
    };
  }

  async removeForProduct(productId: string) {
    if (!Types.ObjectId.isValid(productId)) return;
    await this.subModel
      .deleteMany({ productId: new Types.ObjectId(productId) })
      .exec();
  }
}
