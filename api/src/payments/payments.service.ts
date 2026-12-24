import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { normalizeTunisianPhone } from '../common/phone.js';
import { OrdersService } from '../orders/orders.service.js';
import { Order, type OrderDocument } from '../orders/schemas/order.schema.js';
import type { PaymentWebhookDto } from './dto/payment-webhook.dto.js';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    private readonly ordersService: OrdersService,
  ) {}

  async getCheckout(numero: string, stubEnabled = true) {
    const order = await this.orderModel
      .findOne({ numero: numero.toUpperCase() })
      .lean()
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
    return {
      provider: 'stub',
      numero: order.numero,
      amount: order.total,
      currency: 'TND',
      status: order.paiementStatut ?? 'pending',
      /** En prod : URL Konnect / Paymee / Flouci */
      redirectUrl: null,
      simulateUrl: stubEnabled
        ? `/api/v1/payments/simulate/${order.numero}`
        : null,
    };
  }

  /** Paiement stub : seul le propriétaire de la commande (compte ou téléphone) peut le déclencher. */
  async simulatePay(numero: string, userId?: string, telephone?: string) {
    const order = await this.orderModel
      .findOne({ numero: numero.toUpperCase() })
      .select('userId invite.telephone')
      .lean()
      .exec();
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    const ownsByAccount =
      !!userId && !!order.userId && String(order.userId) === userId;
    const ownsByPhone =
      !!telephone?.trim() &&
      [telephone.trim(), normalizeTunisianPhone(telephone)].includes(
        order.invite.telephone,
      );
    if (!ownsByAccount && !ownsByPhone) {
      // Même réponse que « introuvable » pour ne pas révéler l'existence du numéro
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    return this.ordersService.markPaid(numero, `STUB-${Date.now()}`);
  }

  async handleWebhook(body: PaymentWebhookDto) {
    if (body.status === 'paid') {
      return this.ordersService.markPaid(
        body.numero,
        body.ref ?? `WH-${Date.now()}`,
      );
    }
    // Un échec ne peut qu'abandonner un paiement encore en attente (jamais un paiement réussi).
    const order = await this.orderModel
      .findOneAndUpdate(
        {
          numero: body.numero.toUpperCase(),
          paiement: 'online',
          paiementStatut: 'pending',
        },
        { $set: { paiementStatut: 'failed' } },
        { returnDocument: 'after' },
      )
      .exec();
    if (!order) {
      const existing = await this.orderModel
        .findOne({ numero: body.numero.toUpperCase() })
        .exec();
      if (!existing) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
      return this.ordersService.toPublic(existing);
    }
    return this.ordersService.toPublic(order);
  }
}
