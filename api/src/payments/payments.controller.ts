import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /** Page / init paiement en ligne (stub Konnect/Paymee/Flouci) */
  @Get('checkout/:numero')
  checkout(@Param('numero') numero: string) {
    return this.paymentsService.getCheckout(numero);
  }

  /** Simule le retour provider (webhook / success URL) */
  @Post('webhook')
  webhook(
    @Body()
    body: { numero: string; status: 'paid' | 'failed'; ref?: string },
  ) {
    return this.paymentsService.handleWebhook(body);
  }

  /** Confirme manuellement un paiement stub (dev) */
  @Post('simulate/:numero')
  simulate(@Param('numero') numero: string) {
    return this.paymentsService.simulatePay(numero);
  }
}
