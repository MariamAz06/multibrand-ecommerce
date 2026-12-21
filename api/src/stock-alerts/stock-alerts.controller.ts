import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt.guard.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { StockAlertsService } from './stock-alerts.service.js';

export class SubscribeStockDto {
  @IsString()
  variantSku!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  lang?: string;
}

@Controller('products')
export class StockAlertsController {
  constructor(private readonly service: StockAlertsService) {}

  @Post(':slug/stock-alert')
  @UseGuards(OptionalJwtAuthGuard)
  subscribe(
    @Param('slug') slug: string,
    @Body() dto: SubscribeStockDto,
    @CurrentUser() user: UserDocument | undefined,
  ) {
    return this.service.subscribe(
      slug,
      dto.variantSku,
      dto.email,
      dto.lang,
      user ? String(user._id) : undefined,
    );
  }
}
