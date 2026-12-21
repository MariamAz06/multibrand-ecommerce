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
import { Product, type ProductDocument } from '../products/schemas/product.schema.js';
import type { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { Cart, type CartDocument } from './schemas/cart.schema.js';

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
  ) {
    const product = await this.productModel
      .findOne({ _id: dto.productId, actif: true })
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
      throw new BadRequestException({
        code: 'OUT_OF_STOCK',
        message: 'Stock insuffisant',
      });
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
        throw new BadRequestException({
          code: 'OUT_OF_STOCK',
          message: 'Stock insuffisant',
        });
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
    return this.toPublic(cart, lang);
  }

  async updateItem(
    sessionId: string,
    itemId: string,
    dto: UpdateCartItemDto,
    lang: Locale = DEFAULT_LOCALE,
  ) {
    const cart = await this.findOrCreate(sessionId);
    const item = this.findItem(cart, itemId);

    const product = await this.productModel
      .findById(item.productId)
      .lean()
      .exec();
    const variant = product?.variantes.find((v) => v.sku === item.variantSku);
    if (!variant || variant.stock < dto.quantite) {
      throw new BadRequestException({
        code: 'OUT_OF_STOCK',
        message: 'Stock insuffisant',
      });
    }

    item.quantite = dto.quantite;
    await cart.save();
    return this.toPublic(cart, lang);
  }

  async removeItem(
    sessionId: string,
    itemId: string,
    lang: Locale = DEFAULT_LOCALE,
  ) {
    const cart = await this.findOrCreate(sessionId);
    const before = cart.items.length;
    cart.set(
      'items',
      cart.items.filter((i) => String((i as { _id?: Types.ObjectId })._id) !== itemId),
    );
    if (cart.items.length === before) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Article introuvable dans le panier',
      });
    }
    await cart.save();
    return this.toPublic(cart, lang);
  }

  private findItem(cart: CartDocument, itemId: string) {
    const item = cart.items.find(
      (i) => String((i as { _id?: Types.ObjectId })._id) === itemId,
    ) as (typeof cart.items)[number] & { _id: Types.ObjectId; quantite: number; productId: Types.ObjectId; variantSku: string };
    if (!item) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Article introuvable dans le panier',
      });
    }
    return item;
  }

  async clear(sessionId: string) {
    const cart = await this.findOrCreate(sessionId);
    cart.items.splice(0, cart.items.length);
    await cart.save();
    return { items: [], sousTotal: 0, count: 0 };
  }

  /** Fusionne le panier session dans le panier utilisateur à la connexion */
  async mergeSessionToUser(sessionId: string, userId: string) {
    const sessionCart = await this.cartModel.findOne({ sessionId }).exec();
    if (!sessionCart?.items.length) {
      await this.ensureUserCart(userId);
      return;
    }

    let userCart = await this.cartModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!userCart) {
      userCart = await this.cartModel.create({
        userId: new Types.ObjectId(userId),
        items: [],
      });
    }

    for (const line of sessionCart.items) {
      const existing = userCart.items.find(
        (i) =>
          String(i.productId) === String(line.productId) &&
          i.variantSku === line.variantSku,
      );
      if (existing) {
        existing.quantite += line.quantite;
      } else {
        userCart.items.push({
          productId: line.productId,
          variantSku: line.variantSku,
          quantite: line.quantite,
        });
      }
    }

    await userCart.save();

    // Remplace le panier session par une copie miroir (même contenu)
    sessionCart.items.splice(0, sessionCart.items.length, ...userCart.items.map((i) => ({
      productId: i.productId,
      variantSku: i.variantSku,
      quantite: i.quantite,
    })));
    await sessionCart.save();
  }

  private async ensureUserCart(userId: string) {
    const exists = await this.cartModel
      .exists({ userId: new Types.ObjectId(userId) })
      .exec();
    if (!exists) {
      await this.cartModel.create({
        userId: new Types.ObjectId(userId),
        items: [],
      });
    }
  }

  private async findOrCreate(sessionId: string) {
    let cart = await this.cartModel.findOne({ sessionId }).exec();
    if (!cart) {
      cart = await this.cartModel.create({ sessionId, items: [] });
    }
    return cart;
  }

  private async toPublic(cart: CartDocument, lang: Locale) {
    const enriched = [];
    let sousTotal = 0;

    for (const item of cart.items) {
      const product = await this.productModel
        .findById(item.productId)
        .lean()
        .exec();
      if (!product || !product.actif) continue;

      const variant = product.variantes.find((v) => v.sku === item.variantSku);
      if (!variant) continue;

      const unitPrice = product.prixPromo ?? product.prix;
      const lineTotal = unitPrice * item.quantite;
      sousTotal += lineTotal;

      enriched.push({
        _id: String((item as { _id?: Types.ObjectId })._id ?? ''),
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
