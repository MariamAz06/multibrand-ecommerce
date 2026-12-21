import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { OrdersService } from '../orders/orders.service.js';
import { Order, type OrderDocument } from '../orders/schemas/order.schema.js';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    private readonly ordersService: OrdersService,
  ) {}

  async getCheckout(numero: string) {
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
      simulateUrl: `/api/v1/payments/simulate/${order.numero}`,
    };
  }

  async simulatePay(numero: string) {
    const ref = `STUB-${Date.now()}`;
    return this.ordersService.markPaid(numero, ref);
  }

  async handleWebhook(body: {
    numero: string;
    status: 'paid' | 'failed';
    ref?: string;
  }) {
    if (body.status === 'paid') {
      return this.ordersService.markPaid(
        body.numero,
        body.ref ?? `WH-${Date.now()}`,
      );
    }
    const order = await this.orderModel
      .findOne({ numero: body.numero.toUpperCase() })
      .exec();
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    }
    order.paiementStatut = 'failed';
    await order.save();
    return this.ordersService.toPublic(order);
  }
}
