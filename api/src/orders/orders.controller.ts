import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt.guard.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import {
  CancelOrderDto,
  CreateOrderDto,
  QuoteOrderDto,
} from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @UseGuards(OptionalJwtAuthGuard)
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: UserDocument | undefined,
  ) {
    return this.ordersService.create(
      dto,
      user ? String(user._id) : undefined,
    );
  }

  /** Aperçu du total (coupon, points de fidélité, livraison) sans créer de commande */
  @Post('quote')
  @UseGuards(OptionalJwtAuthGuard)
  quote(
    @Body() dto: QuoteOrderDto,
    @CurrentUser() user: UserDocument | undefined,
  ) {
    return this.ordersService.quote(dto, user ? String(user._id) : undefined);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: UserDocument) {
    return this.ordersService.listForUser(String(user._id));
  }

  @Get('mine/:numero')
  @UseGuards(JwtAuthGuard)
  mineOne(
    @CurrentUser() user: UserDocument,
    @Param('numero') numero: string,
  ) {
    return this.ordersService.findByNumeroForUser(
      numero,
      String(user._id),
    );
  }

  @Post('mine/:numero/cancel')
  @UseGuards(JwtAuthGuard)
  cancelMine(
    @CurrentUser() user: UserDocument,
    @Param('numero') numero: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.ordersService.cancelForUser(
      numero,
      String(user._id),
      dto.motif,
    );
  }

  @Post(':numero/cancel')
  cancelGuest(
    @Param('numero') numero: string,
    @Body() dto: CancelOrderDto,
  ) {
    return this.ordersService.cancelForGuest(
      numero,
      dto.telephone ?? '',
      dto.motif,
    );
  }

  @Get(':numero')
  findByNumero(
    @Param('numero') numero: string,
    @Query('telephone') telephone: string,
  ) {
    return this.ordersService.findByNumero(numero, telephone ?? '');
  }
}
