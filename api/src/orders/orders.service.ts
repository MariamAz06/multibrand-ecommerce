import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import {
  Types,
  type ClientSession,
  type Connection,
  type Model,
} from 'mongoose';
import {
  DEFAULT_LOCALE,
  parseLocale,
  resolveLocalized,
  type Locale,
} from '../common/locale.js';
import { normalizeTunisianPhone } from '../common/phone.js';
import { effectivePrice } from '../common/price.js';
import { tunisDay } from '../common/tunis-date.js';
import { CouponsService } from '../coupons/coupons.service.js';
import { LoyaltyService, pointsEarnedFor } from '../loyalty/loyalty.service.js';
import { formatTnd, MailService } from '../mail/mail.service.js';
import type { EmailKind } from '../mail/mail.templates.js';
import {
  Product,
  type ProductDocument,
} from '../products/schemas/product.schema.js';
import { StockAlertsService } from '../stock-alerts/stock-alerts.service.js';
import { User, type UserDocument } from '../users/schemas/user.schema.js';
import type { CreateOrderDto, QuoteOrderDto } from './dto/create-order.dto.js';
import { calcShipping } from './shipping.js';
import { Counter, type CounterDocument } from './schemas/counter.schema.js';
import {
  ORDER_STATUSES,
  Order,
  type OrderDocument,
  type OrderItem,
  type OrderStatus,
} from './schemas/order.schema.js';

/** Statuts depuis lesquels le client peut annuler lui-même */
const CLIENT_CANCELLABLE: OrderStatus[] = ['en_attente', 'confirmee'];
/** Statuts depuis lesquels un admin peut annuler */
const ADMIN_CANCELLABLE: OrderStatus[] = [
  'en_attente',
  'confirmee',
  'expediee',
];

/** Transitions « avant » autorisées pour un changement de statut admin (hors annulation). */
const STATUS_RANK: Partial<Record<OrderStatus, number>> = {
  en_attente: 0,
  confirmee: 1,
  expediee: 2,
  livree: 3,
};

type LineInput = { productId: string; variantSku: string; quantite: number };

/** Fusionne les lignes identiques (même produit + variante) pour éviter les doubles décréments / contrôles de stock partiels. */
function mergeLines<T extends LineInput>(lines: T[]): T[] {
  const merged = new Map<string, T>();
  for (const line of lines) {
    const key = `${line.productId}::${line.variantSku}`;
    const hit = merged.get(key);
    if (hit) hit.quantite += line.quantite;
    else merged.set(key, { ...line });
  }
  return [...merged.values()];
}

/** Variantes possibles d'un numéro de téléphone stocké (ancienne saisie brute ou forme normalisée). */
function phoneVariants(raw: string): string[] {
  const trimmed = raw.trim();
  return [...new Set([trimmed, normalizeTunisianPhone(trimmed)])];
}

export interface UpdateStatusExtra {
  note?: string;
  transporteur?: string;
  suiviNumero?: string;
}

export interface OrderListFilter {
  statut?: OrderStatus;
  from?: Date;
  to?: Date;
  q?: string;
  limit?: number;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly couponsService: CouponsService,
    private readonly loyalty: LoyaltyService,
    private readonly mail: MailService,
    private readonly stockAlerts: StockAlertsService,
  ) {}

  /* ------------------------------------------------------------------ */
  /* Devis (aperçu coupon / fidélité / livraison)                        */
  /* ------------------------------------------------------------------ */

  async quote(dto: QuoteOrderDto, userId?: string) {
    let sousTotal = 0;
    for (const line of mergeLines(dto.items)) {
      if (!Types.ObjectId.isValid(line.productId)) {
        throw new BadRequestException({ code: 'INVALID_PRODUCT' });
      }
      const product = await this.productModel
        .findOne({
          _id: line.productId,
          actif: true,
          brandActif: { $ne: false },
        })
        .select('prix prixPromo variantes')
        .lean()
        .exec();
      const variant = product?.variantes.find((v) => v.sku === line.variantSku);
      if (!product || !variant) {
        throw new BadRequestException({
          code: 'VARIANT_NOT_FOUND',
          message: 'Variante introuvable',
        });
      }
      if (variant.stock < line.quantite) {
        throw new BadRequestException({
          code: 'OUT_OF_STOCK',
          message: `Stock insuffisant pour ${line.variantSku}`,
        });
      }
      sousTotal += effectivePrice(product) * line.quantite;
    }

    const pricing = await this.computePricing({
      sousTotal,
      couponCode: dto.couponCode,
      gouvernorat: dto.gouvernorat,
      pointsUtilises: dto.pointsUtilises,
      userId,
    });

    return {
      sousTotal,
      remise: pricing.remise,
      couponCode: pricing.coupon?.code ?? null,
      pointsUtilises: pricing.pointsUtilises,
      remiseFidelite: pricing.remiseFidelite,
      fraisLivraison: pricing.fraisLivraison,
      total: pricing.total,
      pointsGagnes: pricing.pointsGagnes,
      soldePoints: pricing.soldePoints,
    };
  }

  private async computePricing(input: {
    sousTotal: number;
    couponCode?: string;
    gouvernorat?: string;
    pointsUtilises?: number;
    userId?: string;
    session?: ClientSession;
  }) {
    const { remise, coupon } = await this.couponsService.validateAndCompute(
      input.couponCode,
      input.sousTotal,
      input.session,
    );
    const afterCoupon = Math.max(0, input.sousTotal - remise);
    const loyalty = await this.loyalty.previewRedeem(
      input.userId,
      input.pointsUtilises,
      afterCoupon,
    );
    const afterRemises = Math.max(0, afterCoupon - loyalty.remise);
    const fraisLivraison = calcShipping(afterRemises, input.gouvernorat);
    return {
      remise,
      coupon,
      pointsUtilises: loyalty.points,
      remiseFidelite: loyalty.remise,
      soldePoints: loyalty.solde,
      fraisLivraison,
      total: afterRemises + fraisLivraison,
      pointsGagnes: input.userId ? pointsEarnedFor(afterRemises) : 0,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Création                                                            */
  /* ------------------------------------------------------------------ */

  async create(dto: CreateOrderDto, userId?: string) {
    const lang = parseLocale(dto.lang) || DEFAULT_LOCALE;
    const paiement = dto.paiement ?? 'cod';
    const invite = {
      nom: dto.invite.nom.trim(),
      telephone: normalizeTunisianPhone(dto.invite.telephone),
      adresse: dto.invite.adresse.trim(),
      gouvernorat: dto.invite.gouvernorat,
      email: dto.invite.email,
      notes: dto.invite.notes,
    };
    const lines = mergeLines(dto.items);

    // Rejoué en entier sur conflit d'écriture : aucun effet hors session ici.
    const { order } = await this.connection.transaction(
      async (session) => {
        const orderItems: OrderItem[] = [];
        let sousTotal = 0;

        for (const line of lines) {
          const product = await this.productModel
            .findOneAndUpdate(
              {
                _id: new Types.ObjectId(line.productId),
                actif: true,
                brandActif: { $ne: false },
                variantes: {
                  $elemMatch: {
                    sku: line.variantSku,
                    stock: { $gte: line.quantite },
                  },
                },
              },
              {
                $inc: {
                  'variantes.$.stock': -line.quantite,
                  popularite: line.quantite,
                },
              },
              { returnDocument: 'after', session },
            )
            .lean()
            .exec();

          if (!product) {
            throw new BadRequestException({
              code: 'OUT_OF_STOCK',
              message: `Stock insuffisant pour ${line.variantSku}`,
            });
          }

          const variant = product.variantes.find(
            (v) => v.sku === line.variantSku,
          );
          if (!variant) {
            throw new BadRequestException({
              code: 'VARIANT_NOT_FOUND',
              message: 'Variante introuvable',
            });
          }

          const prix = effectivePrice(product);
          sousTotal += prix * line.quantite;

          orderItems.push({
            productId: product._id as Types.ObjectId,
            titre: resolveLocalized(product.titre, lang),
            slug: product.slug,
            variantSku: variant.sku,
            taille: variant.taille,
            couleur: variant.couleur,
            prix,
            quantite: line.quantite,
            image: product.images[0],
          });
        }

        const pricing = await this.computePricing({
          sousTotal,
          couponCode: dto.couponCode,
          gouvernorat: dto.invite.gouvernorat,
          pointsUtilises: dto.pointsUtilises,
          userId,
          session,
        });
        // Réservation atomique de l'utilisation du coupon, dans la même transaction.
        if (pricing.coupon) {
          await this.couponsService.claimForOrder(
            String(pricing.coupon._id),
            session,
          );
        }
        const numero = await this.nextNumero(session);

        const [order] = await this.orderModel.create(
          [
            {
              numero,
              userId: userId ? new Types.ObjectId(userId) : undefined,
              invite,
              items: orderItems,
              sousTotal,
              remise: pricing.remise,
              couponCode: pricing.coupon?.code,
              fraisLivraison: pricing.fraisLivraison,
              total: pricing.total,
              paiement,
              paiementStatut: paiement === 'online' ? 'pending' : undefined,
              statut: 'en_attente',
              modeLivraison: 'standard',
              lang,
              pointsUtilises: pricing.pointsUtilises,
              remiseFidelite: pricing.remiseFidelite,
              pointsGagnes: pricing.pointsGagnes,
              historiqueStatuts: [
                {
                  statut: 'en_attente',
                  at: new Date(),
                  note: 'Commande créée',
                },
              ],
            },
          ],
          { session },
        );

        if (userId && pricing.pointsUtilises > 0) {
          await this.loyalty.redeem(
            userId,
            pricing.pointsUtilises,
            numero,
            session,
          );
        }
        return { order };
      },
    );

    void this.sendOrderEmail('order_created', order);

    const publicOrder = this.toPublic(order);
    if (paiement === 'online') {
      return {
        ...publicOrder,
        paymentUrl: `/api/v1/payments/checkout/${order.numero}`,
      };
    }
    return publicOrder;
  }

  /* ------------------------------------------------------------------ */
  /* Lecture                                                             */
  /* ------------------------------------------------------------------ */

  async findByNumero(numero: string, telephone: string) {
    const order = await this.orderModel
      .findOne({
        numero: numero.toUpperCase(),
        'invite.telephone': { $in: phoneVariants(telephone) },
      })
      .lean()
      .exec();

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    return this.toPublic(order as OrderDocument);
  }

  async findByNumeroForUser(numero: string, userId: string) {
    const order = await this.orderModel
      .findOne({
        numero: numero.toUpperCase(),
        userId: new Types.ObjectId(userId),
      })
      .lean()
      .exec();

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Commande introuvable',
      });
    }

    return this.toPublic(order as OrderDocument);
  }

  async listForUser(userId: string) {
    const items = await this.orderModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return items.map((o) => this.toPublic(o as OrderDocument));
  }

  async listAll(filter: OrderListFilter | OrderStatus = {}) {
    const f: OrderListFilter =
      typeof filter === 'string' ? { statut: filter } : filter;
    const query: Record<string, unknown> = {};
    if (f.statut) query.statut = f.statut;
    if (f.from || f.to) {
      query.createdAt = {
        ...(f.from ? { $gte: f.from } : {}),
        ...(f.to ? { $lte: f.to } : {}),
      };
    }
    if (f.q?.trim()) {
      const rx = new RegExp(
        f.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i',
      );
      query.$or = [
        { numero: rx },
        { 'invite.nom': rx },
        { 'invite.telephone': rx },
      ];
    }
    const items = await this.orderModel
      .find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(f.limit ?? 100, 2000))
      .lean()
      .exec();
    return items.map((o) => this.toPublic(o as OrderDocument));
  }

  /* ------------------------------------------------------------------ */
  /* Annulation                                                          */
  /* ------------------------------------------------------------------ */

  async cancelForUser(numero: string, userId: string, motif?: string) {
    const order = await this.orderModel
      .findOne({
        numero: numero.toUpperCase(),
        userId: new Types.ObjectId(userId),
      })
      .select('numero statut')
      .lean()
      .exec();
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    return this.cancelOrder(
      order.numero,
      CLIENT_CANCELLABLE,
      `Annulée par le client${motif ? ` : ${motif}` : ''}`,
    );
  }

  async cancelForGuest(numero: string, telephone: string, motif?: string) {
    const order = await this.orderModel
      .findOne({
        numero: numero.toUpperCase(),
        'invite.telephone': { $in: phoneVariants(telephone) },
      })
      .select('numero statut')
      .lean()
      .exec();
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    return this.cancelOrder(
      order.numero,
      CLIENT_CANCELLABLE,
      `Annulée par le client${motif ? ` : ${motif}` : ''}`,
    );
  }

  /**
   * Annulation atomique + restitution du stock, du coupon et des points,
   * le tout dans une seule transaction : soit tout est restitué, soit rien.
   * Le `findOneAndUpdate` conditionnel garantit qu'on ne restitue qu'une fois.
   */
  private async cancelOrder(
    numero: string,
    allowedFrom: OrderStatus[],
    note: string,
  ) {
    const exists = await this.orderModel.exists({ numero });
    if (!exists) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });

    const { order, restocked } = await this.connection.transaction(
      async (session) => {
        const restocked = new Map<string, string[]>();
        const current = await this.orderModel
          .findOne({ numero })
          .select('paiementStatut')
          .session(session)
          .lean()
          .exec();

        const order = await this.orderModel
          .findOneAndUpdate(
            { numero, statut: { $in: allowedFrom } },
            {
              $set: {
                statut: 'annulee',
                ...(current?.paiementStatut === 'paid'
                  ? { paiementStatut: 'refunded' }
                  : {}),
              },
              $push: {
                historiqueStatuts: { statut: 'annulee', at: new Date(), note },
              },
            },
            { returnDocument: 'after', session },
          )
          .exec();

        if (!order) {
          throw new BadRequestException({
            code: 'ORDER_NOT_CANCELLABLE',
            message: 'Cette commande ne peut plus être annulée',
          });
        }

        // 1) Restitution du stock
        for (const item of order.items) {
          if (!item.productId) continue;
          const before = await this.productModel
            .findById(item.productId)
            .select('variantes')
            .session(session)
            .lean()
            .exec();
          const wasOut =
            (before?.variantes.find((v) => v.sku === item.variantSku)?.stock ??
              1) <= 0;
          await this.productModel
            .updateOne(
              { _id: item.productId },
              {
                $inc: {
                  'variantes.$[v].stock': item.quantite,
                  popularite: -item.quantite,
                },
              },
              { arrayFilters: [{ 'v.sku': item.variantSku }], session },
            )
            .exec();
          // La popularité ne descend jamais sous zéro
          await this.productModel
            .updateOne(
              { _id: item.productId, popularite: { $lt: 0 } },
              { $set: { popularite: 0 } },
              { session },
            )
            .exec();
          // N'alerter que si la variante était réellement en rupture avant la remise en stock
          if (wasOut) {
            const key = String(item.productId);
            restocked.set(key, [
              ...(restocked.get(key) ?? []),
              item.variantSku,
            ]);
          }
        }

        // 2) Coupon + points
        if (order.couponCode) {
          await this.couponsService.decrementUse(order.couponCode, session);
        }
        if (order.userId && order.pointsUtilises > 0) {
          await this.loyalty.credit(
            String(order.userId),
            order.pointsUtilises,
            'refund',
            order.numero,
            session,
          );
        }
        return { order, restocked };
      },
    );

    // 3) Notifications (hors transaction)
    void this.sendOrderEmail('order_cancelled', order);
    for (const [productId, skus] of restocked) {
      void this.stockAlerts
        .notifyRestocked(productId, skus)
        .catch((e: Error) => this.logger.warn(e.message));
    }

    return this.toPublic(order);
  }

  /* ------------------------------------------------------------------ */
  /* Statuts (admin) / paiement                                          */
  /* ------------------------------------------------------------------ */

  async updateStatus(
    numero: string,
    statut: OrderStatus,
    extra: UpdateStatusExtra | string = {},
  ) {
    const { note, transporteur, suiviNumero }: UpdateStatusExtra =
      typeof extra === 'string' ? { note: extra } : extra;

    if (!ORDER_STATUSES.includes(statut)) {
      throw new BadRequestException({ code: 'INVALID_STATUS' });
    }

    const order = await this.orderModel
      .findOne({ numero: numero.toUpperCase() })
      .exec();
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    if (order.statut === 'annulee') {
      throw new BadRequestException({
        code: 'ORDER_CANCELLED',
        message: 'Une commande annulée ne peut plus changer de statut',
      });
    }

    if (statut === 'annulee') {
      return this.cancelOrder(
        order.numero,
        ADMIN_CANCELLABLE,
        note?.trim() || 'Annulée par l’administration',
      );
    }

    const changed = order.statut !== statut;
    if (changed) {
      const from = STATUS_RANK[order.statut];
      const to = STATUS_RANK[statut];
      // Une commande livrée est définitive (points déjà crédités) ; pas de retour arrière.
      if (from !== undefined && to !== undefined && to < from) {
        throw new BadRequestException({
          code: 'INVALID_TRANSITION',
          message: 'Transition de statut impossible',
        });
      }
    }

    order.statut = statut;
    if (statut === 'expediee') {
      if (transporteur !== undefined) order.transporteur = transporteur.trim();
      if (suiviNumero !== undefined) order.suiviNumero = suiviNumero.trim();
    }
    if (changed) {
      order.historiqueStatuts.push({ statut, at: new Date(), note });
    }

    // Crédit des points : réservation atomique (une seule fois, même en cas de requêtes concurrentes)
    if (
      statut === 'livree' &&
      order.userId &&
      !order.pointsCredites &&
      order.pointsGagnes > 0
    ) {
      const userId = String(order.userId);
      const points = order.pointsGagnes;
      await this.connection.transaction(async (session) => {
        const res = await this.orderModel
          .updateOne(
            { _id: order._id, pointsCredites: { $ne: true } },
            { $set: { pointsCredites: true } },
            { session },
          )
          .exec();
        if (res.modifiedCount !== 1) return;
        await this.loyalty.credit(userId, points, 'earn', order.numero, session);
      });
      order.pointsCredites = true;
    }
    await order.save();

    if (changed) {
      const kind: EmailKind | undefined =
        statut === 'confirmee'
          ? 'order_confirmed'
          : statut === 'expediee'
            ? 'order_shipped'
            : statut === 'livree'
              ? 'order_delivered'
              : undefined;
      if (kind) void this.sendOrderEmail(kind, order);
    }
    return this.toPublic(order);
  }

  /** Paiement en ligne reçu — idempotent, réservé aux commandes en ligne non annulées. */
  async markPaid(numero: string, ref: string) {
    const order = await this.orderModel
      .findOne({ numero: numero.toUpperCase() })
      .exec();
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    if (order.paiement !== 'online') {
      throw new BadRequestException({
        code: 'NOT_ONLINE',
        message: 'Cette commande n’est pas en paiement en ligne',
      });
    }
    if (order.statut === 'annulee') {
      throw new BadRequestException({
        code: 'ORDER_CANCELLED',
        message: 'Une commande annulée ne peut plus être payée',
      });
    }
    if (order.paiementStatut === 'paid') {
      return this.toPublic(order);
    }

    const updated = await this.orderModel
      .findOneAndUpdate(
        {
          _id: order._id,
          statut: { $ne: 'annulee' },
          paiementStatut: { $ne: 'paid' },
        },
        {
          $set: {
            paiementStatut: 'paid',
            paiementRef: ref,
            ...(order.statut === 'en_attente' ? { statut: 'confirmee' } : {}),
          },
          ...(order.statut === 'en_attente'
            ? {
                $push: {
                  historiqueStatuts: {
                    statut: 'confirmee',
                    at: new Date(),
                    note: 'Paiement en ligne reçu',
                  },
                },
              }
            : {}),
        },
        { returnDocument: 'after' },
      )
      .exec();
    if (!updated) {
      // Annulée ou déjà payée entre-temps
      const fresh = await this.orderModel.findById(order._id).exec();
      if (fresh?.paiementStatut === 'paid') return this.toPublic(fresh);
      throw new BadRequestException({ code: 'ORDER_CANCELLED' });
    }
    if (order.statut === 'en_attente') {
      void this.sendOrderEmail('order_confirmed', updated);
    }
    return this.toPublic(updated);
  }

  /* ------------------------------------------------------------------ */
  /* Statistiques admin                                                  */
  /* ------------------------------------------------------------------ */

  async dashboardStats() {
    const [ordersCount, caAgg, ruptures] = await Promise.all([
      this.orderModel.countDocuments({ statut: { $ne: 'annulee' } }),
      this.orderModel.aggregate<{ total: number }>([
        { $match: { statut: { $ne: 'annulee' } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      this.productModel.countDocuments({
        actif: true,
        'variantes.stock': { $lte: 0 },
      }),
    ]);

    return {
      commandes: ordersCount,
      chiffreAffaires: caAgg[0]?.total ?? 0,
      ruptures,
    };
  }

  async advancedStats(rawDays = 30) {
    const days = Math.min(Math.max(Math.trunc(rawDays) || 30, 7), 365);
    const now = new Date();
    const tz = 'Africa/Tunis';
    // Début (minuit, heure de Tunis, UTC+1 sans changement d'heure) du premier jour affiché :
    // la période, la série quotidienne et le top produits couvrent exactement les mêmes jours.
    const firstDay = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(
      new Date(now.getTime() - (days - 1) * 86_400_000),
    );
    const from = new Date(`${firstDay}T00:00:00+01:00`);
    const prevFrom = new Date(from.getTime() - days * 86_400_000);
    const valid = { statut: { $ne: 'annulee' } };

    const totalsFor = async (start: Date, end: Date) => {
      const [agg] = await this.orderModel.aggregate<{
        ca: number;
        commandes: number;
      }>([
        { $match: { ...valid, createdAt: { $gte: start, $lt: end } } },
        {
          $group: { _id: null, ca: { $sum: '$total' }, commandes: { $sum: 1 } },
        },
      ]);
      const ca = agg?.ca ?? 0;
      const commandes = agg?.commandes ?? 0;
      return {
        ca,
        commandes,
        panierMoyen: commandes > 0 ? Math.round(ca / commandes) : 0,
      };
    };

    const [
      current,
      previous,
      daily,
      topProduits,
      statuts,
      gouvernorats,
      paiements,
      nouveauxClients,
      annulees,
      fidelite,
    ] = await Promise.all([
      totalsFor(from, now),
      totalsFor(prevFrom, from),
      this.orderModel.aggregate<{ _id: string; ca: number; commandes: number }>(
        [
          { $match: { ...valid, createdAt: { $gte: from } } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$createdAt',
                  timezone: tz,
                },
              },
              ca: { $sum: '$total' },
              commandes: { $sum: 1 },
            },
          },
        ],
      ),
      this.orderModel.aggregate<{
        _id: string;
        titre: string;
        image?: string;
        quantite: number;
        ca: number;
      }>([
        { $match: { ...valid, createdAt: { $gte: from } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.slug',
            titre: { $first: '$items.titre' },
            image: { $first: '$items.image' },
            quantite: { $sum: '$items.quantite' },
            ca: { $sum: { $multiply: ['$items.prix', '$items.quantite'] } },
          },
        },
        { $sort: { quantite: -1, ca: -1 } },
        { $limit: 5 },
      ]),
      this.orderModel.aggregate<{ _id: string; n: number }>([
        { $match: { createdAt: { $gte: from } } },
        { $group: { _id: '$statut', n: { $sum: 1 } } },
      ]),
      this.orderModel.aggregate<{ _id: string; n: number; ca: number }>([
        { $match: { ...valid, createdAt: { $gte: from } } },
        {
          $group: {
            _id: '$invite.gouvernorat',
            n: { $sum: 1 },
            ca: { $sum: '$total' },
          },
        },
        { $sort: { n: -1 } },
        { $limit: 5 },
      ]),
      this.orderModel.aggregate<{ _id: string; n: number }>([
        { $match: { ...valid, createdAt: { $gte: from } } },
        { $group: { _id: '$paiement', n: { $sum: 1 } } },
      ]),
      this.userModel.countDocuments({
        createdAt: { $gte: from },
        role: 'client',
      }),
      this.orderModel.countDocuments({
        statut: 'annulee',
        createdAt: { $gte: from },
      }),
      this.orderModel.aggregate<{ points: number; remise: number }>([
        { $match: { ...valid, createdAt: { $gte: from } } },
        {
          $group: {
            _id: null,
            points: { $sum: '$pointsUtilises' },
            remise: { $sum: '$remiseFidelite' },
          },
        },
      ]),
    ]);

    // Série quotidienne complète (jours sans vente = 0)
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    const dailyMap = new Map(daily.map((d) => [d._id, d]));
    const serie: Array<{ date: string; ca: number; commandes: number }> = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const key = fmt.format(new Date(now.getTime() - i * 86_400_000));
      const hit = dailyMap.get(key);
      serie.push({
        date: key,
        ca: hit?.ca ?? 0,
        commandes: hit?.commandes ?? 0,
      });
    }

    const evolution = (cur: number, prev: number) =>
      prev === 0
        ? cur > 0
          ? 100
          : 0
        : Math.round(((cur - prev) / prev) * 100);

    return {
      jours: days,
      periode: current,
      precedente: previous,
      evolution: {
        ca: evolution(current.ca, previous.ca),
        commandes: evolution(current.commandes, previous.commandes),
        panierMoyen: evolution(current.panierMoyen, previous.panierMoyen),
      },
      serie,
      topProduits: topProduits.map((p) => ({
        slug: p._id,
        titre: p.titre,
        image: p.image,
        quantite: p.quantite,
        ca: p.ca,
      })),
      statuts: Object.fromEntries(statuts.map((s) => [s._id, s.n])),
      gouvernorats: gouvernorats.map((g) => ({
        gouvernorat: g._id,
        commandes: g.n,
        ca: g.ca,
      })),
      paiements: Object.fromEntries(paiements.map((p) => [p._id, p.n])),
      nouveauxClients,
      annulees,
      fidelite: {
        pointsUtilises: fidelite[0]?.points ?? 0,
        remiseTotale: fidelite[0]?.remise ?? 0,
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Export CSV                                                          */
  /* ------------------------------------------------------------------ */

  async exportCsv(filter: OrderListFilter) {
    const orders = await this.listAll({ ...filter, limit: 2000 });
    const header = [
      'numero',
      'date',
      'statut',
      'client',
      'telephone',
      'email',
      'gouvernorat',
      'adresse',
      'articles',
      'sous_total',
      'remise_coupon',
      'coupon',
      'remise_fidelite',
      'livraison',
      'total',
      'paiement',
      'paiement_statut',
      'transporteur',
      'suivi',
    ];
    const cell = (value: string | number | null | undefined): string => {
      let s = value == null ? '' : String(value);
      // Neutralise l'injection de formules dans Excel/Sheets
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return /[",\n;]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const rows = orders.map((o) =>
      [
        o.numero,
        o.createdAt ? new Date(o.createdAt).toISOString() : '',
        o.statut,
        o.invite.nom,
        o.invite.telephone,
        o.invite.email ?? '',
        o.invite.gouvernorat,
        o.invite.adresse,
        o.items
          .map((i) => `${i.quantite}x ${i.titre} (${i.taille}/${i.couleur})`)
          .join(' | '),
        o.sousTotal / 1000,
        (o.remise ?? 0) / 1000,
        o.couponCode ?? '',
        (o.remiseFidelite ?? 0) / 1000,
        o.fraisLivraison / 1000,
        o.total / 1000,
        o.paiement,
        o.paiementStatut ?? '',
        o.transporteur ?? '',
        o.suiviNumero ?? '',
      ]
        .map(cell)
        .join(','),
    );
    return `\uFEFF${[header.join(','), ...rows].join('\r\n')}\r\n`;
  }

  /* ------------------------------------------------------------------ */
  /* Utilitaires                                                         */
  /* ------------------------------------------------------------------ */

  private async sendOrderEmail(kind: EmailKind, order: OrderDocument) {
    try {
      let to = order.invite?.email;
      if (!to && order.userId) {
        const user = await this.userModel
          .findById(order.userId)
          .select('email')
          .lean()
          .exec();
        to = user?.email;
      }
      if (!to) return;
      const lang: Locale = parseLocale(order.lang);
      await this.mail.sendTemplate(kind, to, lang, {
        numero: order.numero,
        total: formatTnd(order.total),
        transporteur: order.transporteur,
        suiviNumero: order.suiviNumero,
        points: order.userId ? order.pointsGagnes : 0,
        tel: order.invite?.telephone,
      });
    } catch (err) {
      this.logger.warn(`Email ${kind} non envoyé: ${(err as Error).message}`);
    }
  }

  /**
   * `BTQ-AAAAMMJJ-NNNN` depuis le compteur `counters` du jour, incrémenté dans
   * la transaction de création : deux commandes concurrentes ne peuvent pas
   * obtenir la même séquence, et une commande annulée par rollback n'en consomme pas.
   */
  private async nextNumero(session: ClientSession): Promise<string> {
    const day = tunisDay();
    const prefix = `BTQ-${day}`;
    const key = `orders:${day}`;
    const counter = await this.counterModel
      .findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after', session },
      )
      .lean()
      .exec();
    let seq = counter!.seq;

    // Compteur tout juste créé : reprendre après les numéros déjà attribués ce jour.
    if (seq === 1) {
      const last = await this.orderModel
        .findOne({ numero: new RegExp(`^${prefix}-`) })
        .sort({ numero: -1 })
        .select('numero')
        .session(session)
        .lean()
        .exec();
      if (last) {
        seq = Number(last.numero.slice(prefix.length + 1)) + 1;
        await this.counterModel
          .updateOne({ _id: key }, { $set: { seq } }, { session })
          .exec();
      }
    }
    return `${prefix}-${String(seq).padStart(4, '0')}`;
  }

  toPublic(order: OrderDocument | Record<string, unknown>) {
    const o = order as OrderDocument;
    return {
      _id: String(o._id),
      numero: o.numero,
      userId: o.userId ? String(o.userId) : null,
      invite: o.invite,
      items: o.items,
      sousTotal: o.sousTotal,
      remise: o.remise ?? 0,
      couponCode: o.couponCode ?? null,
      fraisLivraison: o.fraisLivraison,
      total: o.total,
      paiement: o.paiement,
      paiementStatut: o.paiementStatut ?? null,
      paiementRef: o.paiementRef ?? null,
      statut: o.statut,
      modeLivraison: o.modeLivraison,
      transporteur: o.transporteur ?? null,
      suiviNumero: o.suiviNumero ?? null,
      pointsUtilises: o.pointsUtilises ?? 0,
      remiseFidelite: o.remiseFidelite ?? 0,
      pointsGagnes: o.pointsGagnes ?? 0,
      annulable: CLIENT_CANCELLABLE.includes(o.statut),
      historiqueStatuts: o.historiqueStatuts,
      createdAt: (o as { createdAt?: Date }).createdAt,
    };
  }
}
