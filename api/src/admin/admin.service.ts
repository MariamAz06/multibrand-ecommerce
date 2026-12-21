import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { Brand, type BrandDocument } from '../brands/schemas/brand.schema.js';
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
  CreateBrandDto,
  CreateCouponDto,
  CreateProductAdminDto,
  UpdateBrandDto,
  UpdateCouponDto,
  UpdateOrderStatusDto,
  UpdateProductAdminDto,
  UpdateUserAdminDto,
} from './dto/admin.dto.js';

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Brand.name)
    private readonly brandModel: Model<BrandDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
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

  async listProducts() {
    const items = await this.productModel
      .find()
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean()
      .exec();
    return items.map(({ _id, brandId, ...rest }) => ({
      ...rest,
      _id: String(_id),
      brandId: String(brandId),
    }));
  }

  async createProduct(dto: CreateProductAdminDto) {
    const brand = await this.brandModel.findById(dto.brandId).lean().exec();
    if (!brand) {
      throw new BadRequestException({
        code: 'BRAND_NOT_FOUND',
        message: 'Marque introuvable',
      });
    }

    const exists = await this.productModel.exists({
      slug: dto.slug.toLowerCase(),
    });
    if (exists) {
      throw new BadRequestException({
        code: 'SLUG_TAKEN',
        message: 'Slug déjà utilisé',
      });
    }

    const product = await this.productModel.create({
      titre: dto.titre,
      slug: dto.slug.toLowerCase().trim(),
      description: dto.description,
      brandId: new Types.ObjectId(dto.brandId),
      brandSlug: brand.slug,
      brandNom: brand.nom,
      genre: dto.genre,
      type: dto.type,
      prix: dto.prix,
      prixPromo: dto.prixPromo,
      images: dto.images,
      variantes: dto.variantes,
      tags: [],
      popularite: 0,
      actif: dto.actif ?? true,
    });

    return { _id: String(product._id), slug: product.slug };
  }

  async updateProduct(id: string, dto: UpdateProductAdminDto) {
    const product = await this.productModel.findById(id).exec();
    if (!product) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }

    const previousStock = new Map(
      product.variantes.map((v) => [v.sku, v.stock] as const),
    );

    if (dto.titre) product.titre = dto.titre;
    if (dto.description) product.description = dto.description;
    if (dto.prix !== undefined) product.prix = dto.prix;
    if (dto.prixPromo !== undefined) {
      product.prixPromo =
        dto.prixPromo === null ? undefined : dto.prixPromo;
    }
    if (dto.images) product.images = dto.images;
    if (dto.variantes) product.variantes = dto.variantes;
    if (dto.actif !== undefined) product.actif = dto.actif;

    await product.save();

    // Alertes « de retour en stock » pour les variantes qui repassent > 0
    const restocked = product.variantes
      .filter((v) => v.stock > 0 && (previousStock.get(v.sku) ?? 0) <= 0)
      .map((v) => v.sku);
    if (restocked.length > 0 && product.actif) {
      void this.stockAlerts.notifyRestocked(product._id, restocked);
    }

    return { _id: String(product._id), slug: product.slug, actif: product.actif };
  }

  async deleteProduct(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    }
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
      ...(expiresAt !== undefined
        ? { expiresAt: expiresAt ? new Date(expiresAt) : undefined }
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
      throw new BadRequestException({
        code: 'SLUG_TAKEN',
        message: 'Slug déjà utilisé',
      });
    }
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
  }

  async updateBrand(id: string, dto: UpdateBrandDto) {
    const brand = await this.brandModel.findById(id).exec();
    if (!brand) throw new NotFoundException({ code: 'BRAND_NOT_FOUND' });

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
    await brand.save();

    if (dto.nom) {
      // Dénormalisation du nom de marque sur les produits
      await this.productModel
        .updateMany({ brandId: brand._id }, { $set: { brandNom: dto.nom } })
        .exec();
    }
    const { _id, ...rest } = brand.toObject();
    return { ...rest, _id: String(_id) };
  }

  async deleteBrand(id: string) {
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
    const users = await this.userModel
      .find(filter)
      .select('-passwordHash -resetTokenHash -resetTokenExpires -fideliteHistorique')
      .sort({ createdAt: -1 })
      .limit(Math.min(opts.limit ?? 100, 500))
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
