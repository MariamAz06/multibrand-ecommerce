import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt.guard.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { PaymentWebhookDto } from './dto/payment-webhook.dto.js';
import { PaymentsService } from './payments.service.js';

function sameSecret(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Le simulateur de paiement n'existe qu'en dev, ou si `ENABLE_PAYMENT_STUB=true`. */
function stubEnabled(): boolean {
  return (
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_PAYMENT_STUB === 'true'
  );
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /** Page / init paiement en ligne (stub Konnect/Paymee/Flouci) */
  @Get('checkout/:numero')
  checkout(@Param('numero') numero: string) {
    return this.paymentsService.getCheckout(numero, stubEnabled());
  }

  /**
   * Retour provider (webhook). Protégé par un secret partagé (`PAYMENT_WEBHOOK_SECRET`,
   * en-tête `x-webhook-secret`) : sans lui, n'importe qui pourrait marquer une commande payée.
   * En dev sans secret configuré, l'appel reste possible pour faciliter les tests.
   */
  @Post('webhook')
  webhook(
    @Body() body: PaymentWebhookDto,
    @Headers('x-webhook-secret') secret?: string,
  ) {
    const expected = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
    if (expected) {
      if (!secret || !sameSecret(secret, expected)) {
        throw new ForbiddenException({ code: 'WEBHOOK_FORBIDDEN' });
      }
    } else if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenException({ code: 'WEBHOOK_DISABLED' });
    }
    return this.paymentsService.handleWebhook(body);
  }

  /**
   * Confirme manuellement un paiement stub : réservé au propriétaire de la commande
   * (compte connecté ou téléphone de livraison), et désactivé en production.
   */
  @Post('simulate/:numero')
  @UseGuards(OptionalJwtAuthGuard)
  simulate(
    @Param('numero') numero: string,
    @CurrentUser() user: UserDocument | undefined,
    @Query('telephone') telephone?: string,
  ) {
    if (!stubEnabled()) {
      throw new ForbiddenException({ code: 'PAYMENT_STUB_DISABLED' });
    }
    return this.paymentsService.simulatePay(
      numero,
      user ? String(user._id) : undefined,
      telephone,
    );
  }
}
