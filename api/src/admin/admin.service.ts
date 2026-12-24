import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { Brand, type BrandDocument } from '../brands/schemas/brand.schema.js';
import { Cart, type CartDocument } from '../cart/schemas/cart.schema.js';
import { CouponsService } from '../coupons/coupons.service.js';
import { LoyaltyService } from '../loyalty/loyalty.service.js';
import {
  OrdersService,
  type OrderListFilter,
} from '../orders/orders.service.js';
import { Order, type OrderDocument } from '../orders/schemas/order.schema.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import { StockAlertsService } from '../stock-alerts/stock-alerts.service.js';
import { User, type UserDocument } from '../users/schemas/user.schema.js';
import type {
  AdjustVariantStockDto,
  CreateBrandDto,
  CreateCouponDto,
  CreateProductAdminDto,
  UpdateBrandDto,
  UpdateCouponDto,
  UpdateOrderStatusDto,
  UpdateProductAdminDto,
  UpdateUserAdminDto,
  VariantDto,
} from './dto/admin.dto.js';

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function isDuplicateKey(err: unknown): boolean {
  return (err as { code?: number } | null)?.code === 11000;
}

function assertObjectId(id: string, code: string) {
  if (!Types.ObjectId.isValid(id)) {
    throw new NotFoundException({ code });
  }
}

function assertPricing(prix: number, prixPromo?: number | null) {
  if (prixPromo != null && prixPromo >= prix) {
    throw new BadRequestException({
      code: 'INVALID_PROMO',
      message: 'Le prix promo doit être inférieur au prix',
    });
  }
}

function assertUniqueSkus(variantes: VariantDto[]) {
  const seen = new Set<string>();
  for (const v of variantes) {
    if (seen.has(v.sku)) {
      throw new BadRequestException({
        code: 'DUPLICATE_SKU',
        message: `SKU en double : ${v.sku}`,
      });
    }
    seen.add(v.sku);
  }
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Brand.name)
    private readonly brandModel: Model<BrandDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Cart.name) private readonly cartModel: Model<CartDocument>,
    private readonly ordersService: OrdersService,
    private readonly couponsService: CouponsService,
    private readonly stockAlerts: StockAlertsService,
    private readonly reviews: ReviewsService,
    private readonly loyalty: LoyaltyService,
  ) {}

  /* ------------------------------ Dashboard ---------------------------- */

  dashboard() {
    return this.ordersService.dashboardStats();
  }

  dashboardAdvanced(days?: number) {
    return this.ordersService.advancedStats(days);
  }

  stockOverview(threshold?: number) {
    return this.stockAlerts.adminOverview(threshold);
  }

  /* ------------------------------- Orders ------------------------------ */

  listOrders(filter: OrderListFilter) {
    return this.ordersService.listAll(filter);
  }

  exportOrders(filter: OrderListFilter) {
    return this.ordersService.exportCsv(filter);
  }

  updateOrderStatus(numero: string, dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(numero, dto.statut, {
      note: dto.note,
      transporteur: dto.transporteur,
      suiviNumero: dto.suiviNumero,
    });
  }

  /* ------------------------------ Products ----------------------------- */

  private toAdminProduct<T extends { _id: unknown; brandId: unknown }>(p: T) {
    const { _id, brandId, ...rest } = p;
    return { ...rest, _id: String(_id), brandId: String(brandId) };
  }

  async listProducts() {
    const items = await this.productModel
      .find()
      .sort({ updatedAt: -1 })
      .limit(1000)
      .lean()
      .exec();
    return items.map((p) => this.toAdminProduct(p));
  }

  async createProduct(dto: CreateProductAdminDto) {
    assertPricing(dto.prix, dto.prixPromo);
    assertUniqueSkus(dto.variantes);

    const brand = await this.brandModel.findById(dto.brandId).lean().exec();
    if (!brand) {
      throw new BadRequestException({
        code: 'BRAND_NOT_FOUND',
        message: 'Marque introuvable',
      });
    }

    if (await this.productModel.exists({ slug: dto.slug })) {
      throw new ConflictException({
        code: 'SLUG_TAKEN',
        message: 'Slug déjà utilisé',
      });
    }

    try {
      const product = await this.productModel.create({
        titre: dto.titre,
        slug: dto.slug,
        description: dto.description,
        brandId: new Types.ObjectId(dto.brandId),
        brandSlug: brand.slug,
        brandNom: brand.nom,
        brandActif: brand.actif !== false,
        genre: dto.genre,
        type: dto.type,
        sousCategorie: dto.sousCategorie || undefined,
        trancheAge: dto.trancheAge,
        prix: dto.prix,
        prixPromo: dto.prixPromo,
        images: dto.images,
        variantes: dto.variantes,
        tags: dto.tags ?? [],
        popularite: 0,
        actif: dto.actif ?? true,
      });
      return this.toAdminProduct(product.toObject());
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'Slug déjà utilisé',
        });
      }
      throw err;
    }
  }

  async updateProduct(id: string, dto: UpdateProductAdminDto) {
    assertObjectId(id, 'PRODUCT_NOT_FOUND');
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }

    const previousStock = new Map(
      product.variantes.map((v) => [v.sku, v.stock] as const),
    );
    const wasActive = product.actif;

    // Prix : cohérence vérifiée sur les valeurs finales
    const nextPrix = dto.prix ?? product.prix;
    const nextPromo =
      dto.prixPromo === undefined ? product.prixPromo : dto.prixPromo;
    assertPricing(nextPrix, nextPromo);
    if (dto.variantes) assertUniqueSkus(dto.variantes);

    if (dto.slug && dto.slug !== product.slug) {
      if (await this.productModel.exists({ slug: dto.slug, _id: { $ne: product._id } })) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'Slug déjà utilisé',
        });
      }
      product.slug = dto.slug;
    }
    if (dto.brandId && dto.brandId !== String(product.brandId)) {
      const brand = await this.brandModel.findById(dto.brandId).lean().exec();
      if (!brand) {
        throw new BadRequestException({
          code: 'BRAND_NOT_FOUND',
          message: 'Marque introuvable',
        });
      }
      product.brandId = brand._id;
      product.brandSlug = brand.slug;
      product.brandNom = brand.nom;
      product.brandActif = brand.actif !== false;
    }
    if (dto.titre) product.titre = dto.titre;
    if (dto.description) product.description = dto.description;
    if (dto.genre) product.genre = dto.genre;
    if (dto.type) product.type = dto.type;
    if (dto.sousCategorie !== undefined) {
      product.sousCategorie = dto.sousCategorie || undefined;
    }
    if (dto.trancheAge !== undefined) {
      product.trancheAge = dto.trancheAge ?? undefined;
    }
    if (dto.tags) product.tags = dto.tags;
    if (dto.prix !== undefined) product.prix = dto.prix;
    if (dto.prixPromo !== undefined) {
      product.prixPromo = dto.prixPromo === null ? undefined : dto.prixPromo;
    }
    if (dto.images) product.images = dto.images;
    if (dto.actif !== undefined) product.actif = dto.actif;

    try {
      // `variantes` n'est pas modifié ici : `save()` n'écrit que les champs touchés.
      await product.save();
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'Slug déjà utilisé',
        });
      }
      throw err;
    }

    if (dto.variantes) {
      await this.replaceVariants(product._id, dto.variantes, previousStock);
    }

    const fresh = await this.productModel.findById(product._id).lean().exec();
    if (!fresh) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });

    // Alertes « de retour en stock » : variantes qui repassent > 0, ou produit réactivé
    const restocked = fresh.variantes
      .filter(
        (v) =>
          v.stock > 0 && (!wasActive || (previousStock.get(v.sku) ?? 0) <= 0),
      )
      .map((v) => v.sku);
    if (restocked.length > 0 && fresh.actif) {
      void this.stockAlerts
        .notifyRestocked(fresh._id, restocked)
        .catch((e: Error) => this.logger.warn(e.message));
    }

    return this.toAdminProduct(fresh);
  }

  /**
   * Remplace la liste des variantes SANS écraser les ventes concurrentes : pour un SKU dont
   * le stock n'a pas été modifié par l'admin (même valeur qu'à la lecture), on conserve le
   * stock courant en base ; sinon la valeur saisie fait foi.
   */
  private async replaceVariants(
    productId: Types.ObjectId,
    variantes: VariantDto[],
    previousStock: Map<string, number>,
  ) {
    const literal = variantes.map((v) => ({
      taille: v.taille,
      couleur: v.couleur,
      sku: v.sku,
      stock: v.stock,
      prev: previousStock.has(v.sku) ? previousStock.get(v.sku) : null,
    }));
    await this.productModel.updateOne({ _id: productId }, [
      {
        $set: {
          variantes: {
            $map: {
              input: { $literal: literal },
              as: 'n',
              in: {
                $let: {
                  vars: {
                    cur: {
                      $arrayElemAt: [
                        {
                          $filter: {
                            input: '$variantes',
                            as: 'c',
                            cond: { $eq: ['$$c.sku', '$$n.sku'] },
                          },
                        },
                        0,
                      ],
                    },
                  },
                  in: {
                    taille: '$$n.taille',
                    couleur: '$$n.couleur',
                    sku: '$$n.sku',
                    stock: {
                      $cond: [
                        {
                          $and: [
                            { $ne: ['$$cur', null] },
                            { $eq: ['$$n.stock', '$$n.prev'] },
                          ],
                        },
                        '$$cur.stock',
                        '$$n.stock',
                      ],
                    },
                  },
                },
              },
            },
          },
          updatedAt: '$$NOW',
        },
      },
    ]).exec();
  }

  /** Réapprovisionnement / correction atomique du stock d'une variante (sans réécrire le produit). */
  async adjustVariantStock(
    id: string,
    sku: string,
    dto: AdjustVariantStockDto,
  ) {
    assertObjectId(id, 'PRODUCT_NOT_FOUND');
    if (dto.stock === undefined && dto.delta === undefined) {
      throw new BadRequestException({ code: 'STOCK_REQUIRED' });
    }

    const filter: Record<string, unknown> = { _id: new Types.ObjectId(id) };
    let update: Record<string, unknown>;
    if (dto.stock !== undefined) {
      filter['variantes.sku'] = sku;
      update = { $set: { 'variantes.$.stock': dto.stock } };
    } else {
      const delta = dto.delta ?? 0;
      filter.variantes = {
        $elemMatch: { sku, ...(delta < 0 ? { stock: { $gte: -delta } } : {}) },
      };
      update = { $inc: { 'variantes.$.stock': delta } };
    }

    const before = await this.productModel
      .findOneAndUpdate(filter, update, { returnDocument: 'before' })
      .lean()
      .exec();
    if (!before) {
      const exists = await this.productModel.exists({
        _id: new Types.ObjectId(id),
        'variantes.sku': sku,
      });
      if (!exists) throw new NotFoundException({ code: 'VARIANT_NOT_FOUND' });
      throw new BadRequestException({
        code: 'STOCK_NEGATIVE',
        message: 'Le stock ne peut pas être négatif',
      });
    }

    const fresh = await this.productModel.findById(id).lean().exec();
    if (!fresh) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    const prev = before.variantes.find((v) => v.sku === sku)?.stock ?? 0;
    const now = fresh.variantes.find((v) => v.sku === sku)?.stock ?? 0;
    if (prev <= 0 && now > 0 && fresh.actif) {
      void this.stockAlerts
        .notifyRestocked(fresh._id, [sku])
        .catch((e: Error) => this.logger.warn(e.message));
    }
    return this.toAdminProduct(fresh);
  }

  async deleteProduct(id: string) {
    assertObjectId(id, 'PRODUCT_NOT_FOUND');
    const product = await this.productModel.findByIdAndDelete(id).lean().exec();
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }
    await Promise.all([
      this.reviews.removeForProduct(id),
      this.stockAlerts.removeForProduct(id),
      this.userModel
        .updateMany({ favoris: product._id }, { $pull: { favoris: product._id } })
        .exec(),
      this.cartModel
        .updateMany(
          { 'items.productId': product._id },
          { $pull: { items: { productId: product._id } } },
        )
        .exec(),
    ]);
    return { ok: true };
  }

  /* ------------------------------- Coupons ----------------------------- */

  listCoupons() {
    return this.couponsService.listAll();
  }

  createCoupon(dto: CreateCouponDto) {
    return this.couponsService.create({
      code: dto.code,
      type: dto.type,
      valeur: dto.valeur,
      minSousTotal: dto.minSousTotal ?? 0,
      maxUses: dto.maxUses ?? 0,
      actif: dto.actif ?? true,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
  }

  updateCoupon(id: string, dto: UpdateCouponDto) {
    const { expiresAt, ...rest } = dto;
    return this.couponsService.update(id, {
      ...rest,
      // chaîne vide / null → retire l'expiration ; absent → inchangé
      ...(expiresAt !== undefined
        ? { expiresAt: expiresAt ? new Date(expiresAt) : null }
        : {}),
    });
  }

  deleteCoupon(id: string) {
    return this.couponsService.remove(id);
  }

  /* -------------------------------- Brands ----------------------------- */

  async listBrands() {
    const items = await this.brandModel.find().lean().exec();
    return items.map(({ _id, ...rest }) => ({ ...rest, _id: String(_id) }));
  }

  async createBrand(dto: CreateBrandDto) {
    const slug = slugify(dto.slug?.trim() || dto.nom.fr);
    if (slug.length < 2) {
      throw new BadRequestException({
        code: 'SLUG_INVALID',
        message: 'Slug invalide',
      });
    }
    if (await this.brandModel.exists({ slug })) {
      throw new ConflictException({
        code: 'SLUG_TAKEN',
        message: 'Slug déjà utilisé',
      });
    }
    try {
      const brand = await this.brandModel.create({
        nom: dto.nom,
        slug,
        description: dto.description,
        logo: dto.logo || undefined,
        coverImage: dto.coverImage || undefined,
        paysOrigine: dto.paysOrigine || undefined,
        siteOfficiel: dto.siteOfficiel || undefined,
        actif: dto.actif ?? true,
      });
      const { _id, ...rest } = brand.toObject();
      return { ...rest, _id: String(_id) };
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'Slug déjà utilisé',
        });
      }
      throw err;
    }
  }

  async updateBrand(id: string, dto: UpdateBrandDto) {
    assertObjectId(id, 'BRAND_NOT_FOUND');
    const brand = await this.brandModel.findById(id).exec();
    if (!brand) throw new NotFoundException({ code: 'BRAND_NOT_FOUND' });

    let newSlug: string | undefined;
    if (dto.slug !== undefined) {
      newSlug = slugify(dto.slug);
      if (newSlug.length < 2) {
        throw new BadRequestException({
          code: 'SLUG_INVALID',
          message: 'Slug invalide',
        });
      }
      if (newSlug !== brand.slug) {
        if (await this.brandModel.exists({ slug: newSlug, _id: { $ne: brand._id } })) {
          throw new ConflictException({
            code: 'SLUG_TAKEN',
            message: 'Slug déjà utilisé',
          });
        }
        brand.slug = newSlug;
      } else {
        newSlug = undefined;
      }
    }
    if (dto.nom) brand.nom = dto.nom;
    if (dto.description) brand.description = dto.description;
    if (dto.logo !== undefined) brand.logo = dto.logo || undefined;
    if (dto.coverImage !== undefined) {
      brand.coverImage = dto.coverImage || undefined;
    }
    if (dto.paysOrigine !== undefined) {
      brand.paysOrigine = dto.paysOrigine || undefined;
    }
    if (dto.siteOfficiel !== undefined) {
      brand.siteOfficiel = dto.siteOfficiel || undefined;
    }
    if (dto.actif !== undefined) brand.actif = dto.actif;

    try {
      await brand.save();
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw new ConflictException({
          code: 'SLUG_TAKEN',
          message: 'Slug déjà utilisé',
        });
      }
      throw err;
    }

    // Dénormalisation sur les produits (nom, slug, statut)
    const denorm: Record<string, unknown> = {};
    if (dto.nom) denorm.brandNom = dto.nom;
    if (newSlug) denorm.brandSlug = newSlug;
    if (dto.actif !== undefined) denorm.brandActif = dto.actif;
    if (Object.keys(denorm).length > 0) {
      await this.productModel
        .updateMany({ brandId: brand._id }, { $set: denorm })
        .exec();
    }
    const { _id, ...rest } = brand.toObject();
    return { ...rest, _id: String(_id) };
  }

  async deleteBrand(id: string) {
    assertObjectId(id, 'BRAND_NOT_FOUND');
    const brand = await this.brandModel.findById(id).lean().exec();
    if (!brand) throw new NotFoundException({ code: 'BRAND_NOT_FOUND' });
    const count = await this.productModel.countDocuments({ brandId: brand._id });
    if (count > 0) {
      throw new BadRequestException({
        code: 'BRAND_HAS_PRODUCTS',
        message: `Impossible de supprimer : ${count} produit(s) liés. Désactivez la marque à la place.`,
      });
    }
    await this.brandModel.deleteOne({ _id: brand._id }).exec();
    return { ok: true };
  }

  /* -------------------------------- Users ------------------------------ */

  async listUsers(opts: { q?: string; role?: string; limit?: number }) {
    const filter: Record<string, unknown> = {};
    if (opts.role === 'client' || opts.role === 'admin') filter.role = opts.role;
    if (opts.q?.trim()) {
      const rx = new RegExp(
        opts.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i',
      );
      filter.$or = [{ email: rx }, { nom: rx }, { telephone: rx }];
    }
    const limit = Math.min(Math.max(Math.trunc(opts.limit ?? 100) || 100, 1), 500);
    const users = await this.userModel
      .find(filter)
      .select('-passwordHash -resetTokenHash -resetTokenExpires -fideliteHistorique')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();

    const stats = await this.orderModel
      .aggregate<{ _id: Types.ObjectId; commandes: number; depense: number }>([
        {
          $match: {
            userId: { $in: users.map((u) => u._id) },
            statut: { $ne: 'annulee' },
          },
        },
        {
          $group: {
            _id: '$userId',
            commandes: { $sum: 1 },
            depense: { $sum: '$total' },
          },
        },
      ])
      .exec();
    const byUser = new Map(stats.map((s) => [String(s._id), s]));

    return users.map((u) => ({
      _id: String(u._id),
      email: u.email,
      nom: u.nom,
      telephone: u.telephone ?? null,
      role: u.role,
      actif: u.actif !== false,
      pointsFidelite: u.pointsFidelite ?? 0,
      commandes: byUser.get(String(u._id))?.commandes ?? 0,
      depense: byUser.get(String(u._id))?.depense ?? 0,
      createdAt: (u as { createdAt?: Date }).createdAt,
    }));
  }

  async updateUser(id: string, dto: UpdateUserAdminDto, currentAdminId: string) {
    assertObjectId(id, 'USER_NOT_FOUND');
    const user = await this.userModel.findById(id).exec();
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });

    const isSelf = String(user._id) === currentAdminId;
    if (isSelf && (dto.role === 'client' || dto.actif === false)) {
      throw new BadRequestException({
        code: 'CANNOT_EDIT_SELF',
        message: 'Vous ne pouvez pas retirer vos propres droits ni vous bloquer',
      });
    }

    if (dto.role) user.role = dto.role;
    if (dto.actif !== undefined) user.actif = dto.actif;
    await user.save();

    if (dto.ajustementPoints) {
      const delta = Math.max(dto.ajustementPoints, -(user.pointsFidelite ?? 0));
      await this.loyalty.credit(String(user._id), delta, 'adjust');
    }

    const fresh = await this.userModel.findById(id).lean().exec();
    return {
      _id: String(user._id),
      role: fresh?.role,
      actif: fresh?.actif !== false,
      pointsFidelite: fresh?.pointsFidelite ?? 0,
    };
  }

  /* ------------------------------- Reviews ----------------------------- */

  listReviews(visible?: boolean) {
    return this.reviews.adminList({ visible });
  }

  setReviewVisible(id: string, visible: boolean) {
    return this.reviews.adminSetVisible(id, visible);
  }

  deleteReview(id: string) {
    return this.reviews.adminRemove(id);
  }
}
