import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import {
  DEFAULT_LOCALE,
  resolveLocalized,
  type Locale,
} from '../common/locale.js';
import { effectivePrice } from '../common/price.js';
import { Product, type ProductDocument } from '../products/schemas/product.schema.js';
import type { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { Cart, type CartDocument } from './schemas/cart.schema.js';

const OUT_OF_STOCK = {
  code: 'OUT_OF_STOCK',
  message: 'Stock insuffisant',
};

type ItemWithId = CartDocument['items'][number] & { _id?: Types.ObjectId };

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private readonly cartModel: Model<CartDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  async getCart(sessionId: string, lang: Locale = DEFAULT_LOCALE) {
    const cart = await this.findOrCreate(sessionId);
    return this.toPublic(cart, lang);
  }

  async addItem(
    sessionId: string,
    dto: AddCartItemDto,
    lang: Locale = DEFAULT_LOCALE,
    userId?: string,
  ) {
    const product = await this.productModel
      .findOne({ _id: dto.productId, actif: true, brandActif: { $ne: false } })
      .lean()
      .exec();
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Produit introuvable',
      });
    }

    const variant = product.variantes.find((v) => v.sku === dto.variantSku);
    if (!variant) {
      throw new BadRequestException({
        code: 'VARIANT_NOT_FOUND',
        message: 'Variante introuvable',
      });
    }
    if (variant.stock < dto.quantite) {
      throw new BadRequestException(OUT_OF_STOCK);
    }

    const cart = await this.findOrCreate(sessionId);
    const existing = cart.items.find(
      (i) =>
        String(i.productId) === dto.productId &&
        i.variantSku === dto.variantSku,
    );

    if (existing) {
      const nextQty = existing.quantite + dto.quantite;
      if (variant.stock < nextQty) {
        throw new BadRequestException(OUT_OF_STOCK);
      }
      existing.quantite = nextQty;
    } else {
      cart.items.push({
        productId: new Types.ObjectId(dto.productId),
        variantSku: dto.variantSku,
        quantite: dto.quantite,
      });
    }

    await cart.save();
    await this.mirrorToUser(cart, userId);
    return this.toPublic(cart, lang);
  }

  async updateItem(
    sessionId: string,
    itemId: string,
    dto: UpdateCartItemDto,
    lang: Locale = DEFAULT_LOCALE,
    userId?: string,
  ) {
    const cart = await this.findOrCreate(sessionId);
    const item = this.findItem(cart, itemId);

    const product = await this.productModel
      .findOne({ _id: item.productId, actif: true })
      .lean()
      .exec();
    const variant = product?.variantes.find((v) => v.sku === item.variantSku);
    if (!variant || variant.stock < dto.quantite) {
      throw new BadRequestException(OUT_OF_STOCK);
    }

    item.quantite = dto.quantite;
    await cart.save();
    await this.mirrorToUser(cart, userId);
    return this.toPublic(cart, lang);
  }

  async removeItem(
    sessionId: string,
    itemId: string,
    lang: Locale = DEFAULT_LOCALE,
    userId?: string,
  ) {
    const cart = await this.findOrCreate(sessionId);
    const before = cart.items.length;
    cart.set(
      'items',
      cart.items.filter((i) => String((i as ItemWithId)._id) !== itemId),
    );
    if (cart.items.length === before) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Article introuvable dans le panier',
      });
    }
    await cart.save();
    await this.mirrorToUser(cart, userId);
    return this.toPublic(cart, lang);
  }

  private findItem(cart: CartDocument, itemId: string) {
    const item = cart.items.find(
      (i) => String((i as ItemWithId)._id) === itemId,
    );
    if (!item) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Article introuvable dans le panier',
      });
    }
    return item;
  }

  async clear(sessionId: string, userId?: string) {
    const cart = await this.findOrCreate(sessionId);
    cart.items.splice(0, cart.items.length);
    await cart.save();
    await this.mirrorToUser(cart, userId);
    return { items: [], sousTotal: 0, count: 0 };
  }

  /**
   * Fusionne le panier session dans le panier utilisateur à la connexion.
   * Les lignes dont le produit est inactif / supprimé / sans stock sont écartées,
   * les quantités sont plafonnées au stock disponible.
   */
  async mergeSessionToUser(sessionId: string, userId: string) {
    const sessionCart = await this.cartModel.findOne({ sessionId }).exec();
    const userOid = new Types.ObjectId(userId);

    let userCart = await this.cartModel.findOne({ userId: userOid }).exec();
    if (!sessionCart?.items.length) {
      if (!userCart) {
        await this.cartModel.create({ userId: userOid, items: [] });
      }
      return;
    }
    if (!userCart) {
      userCart = await this.cartModel.create({ userId: userOid, items: [] });
    }

    for (const line of sessionCart.items) {
      const existing = userCart.items.find(
        (i) =>
          String(i.productId) === String(line.productId) &&
          i.variantSku === line.variantSku,
      );
      if (existing) {
        // Le panier session est un miroir du panier utilisateur après chaque connexion :
        // additionner doublerait les quantités à chaque reconnexion sur le même appareil.
        existing.quantite = Math.max(existing.quantite, line.quantite);
      } else {
        userCart.items.push({
          productId: line.productId,
          variantSku: line.variantSku,
          quantite: line.quantite,
        });
      }
    }

    const valid = await this.sanitizeLines(
      userCart.items.map((i) => ({
        productId: i.productId,
        variantSku: i.variantSku,
        quantite: i.quantite,
      })),
    );
    userCart.set('items', valid);
    await userCart.save();

    // Remplace le panier session par une copie miroir (même contenu)
    sessionCart.set('items', valid);
    await sessionCart.save();
  }

  /** Retire les lignes invalides et plafonne les quantités au stock. */
  private async sanitizeLines(
    lines: { productId: Types.ObjectId; variantSku: string; quantite: number }[],
  ) {
    if (lines.length === 0) return lines;
    const products = await this.productModel
      .find({ _id: { $in: lines.map((l) => l.productId) }, actif: true })
      .select('variantes.sku variantes.stock')
      .lean()
      .exec();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const out: typeof lines = [];
    for (const line of lines) {
      const variant = byId
        .get(String(line.productId))
        ?.variantes.find((v) => v.sku === line.variantSku);
      if (!variant || variant.stock <= 0) continue;
      out.push({ ...line, quantite: Math.min(line.quantite, variant.stock) });
    }
    return out;
  }

  /** Garde le panier lié au compte à jour pour un utilisateur connecté (multi-appareils). */
  private async mirrorToUser(cart: CartDocument, userId?: string) {
    if (!userId || !Types.ObjectId.isValid(userId)) return;
    await this.cartModel
      .updateOne(
        { userId: new Types.ObjectId(userId) },
        {
          $set: {
            items: cart.items.map((i) => ({
              productId: i.productId,
              variantSku: i.variantSku,
              quantite: i.quantite,
            })),
          },
        },
        { upsert: true },
      )
      .exec();
  }

  private async findOrCreate(sessionId: string) {
    return this.cartModel
      .findOneAndUpdate(
        { sessionId },
        { $setOnInsert: { sessionId, items: [] } },
        { upsert: true, returnDocument: 'after' },
      )
      .exec() as Promise<CartDocument>;
  }

  private async toPublic(cart: CartDocument, lang: Locale) {
    const ids = [...new Set(cart.items.map((i) => String(i.productId)))];
    const products = ids.length
      ? await this.productModel
          .find({ _id: { $in: ids }, actif: true })
          .lean()
          .exec()
      : [];
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const enriched = [];
    let sousTotal = 0;

    for (const item of cart.items) {
      const product = byId.get(String(item.productId));
      if (!product) continue;

      const variant = product.variantes.find((v) => v.sku === item.variantSku);
      if (!variant) continue;

      const unitPrice = effectivePrice(product);
      const lineTotal = unitPrice * item.quantite;
      sousTotal += lineTotal;

      enriched.push({
        _id: String((item as ItemWithId)._id ?? ''),
        productId: String(item.productId),
        variantSku: item.variantSku,
        quantite: item.quantite,
        taille: variant.taille,
        couleur: variant.couleur,
        stock: variant.stock,
        prix: unitPrice,
        prixOriginal: product.prix,
        titre: resolveLocalized(product.titre, lang),
        slug: product.slug,
        image: product.images[0] ?? null,
        genre: product.genre,
        type: product.type,
        marque: resolveLocalized(product.brandNom, lang),
        lineTotal,
      });
    }

    return {
      sessionId: cart.sessionId,
      items: enriched,
      sousTotal,
      count: enriched.reduce((n, i) => n + i.quantite, 0),
    };
  }
}
