import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { DEFAULT_LOCALE, parseLocale } from '../common/locale.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { CartService } from './cart.service.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  private session(sessionId?: string) {
    if (!sessionId?.trim()) {
      throw new BadRequestException({
        code: 'SESSION_REQUIRED',
        message: 'Header X-Session-Id requis',
      });
    }
    return sessionId.trim();
  }

  @Get()
  getCart(
    @Headers('x-session-id') sessionId: string | undefined,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.getCart(
      this.session(sessionId),
      parseLocale(lang) || DEFAULT_LOCALE,
    );
  }

  @Post('items')
  addItem(
    @Headers('x-session-id') sessionId: string | undefined,
    @Body() dto: AddCartItemDto,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.addItem(
      this.session(sessionId),
      dto,
      parseLocale(lang),
    );
  }

  @Patch('items/:itemId')
  updateItem(
    @Headers('x-session-id') sessionId: string | undefined,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateCartItemDto,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.updateItem(
      this.session(sessionId),
      itemId,
      dto,
      parseLocale(lang),
    );
  }

  @Delete('items/:itemId')
  removeItem(
    @Headers('x-session-id') sessionId: string | undefined,
    @Param('itemId') itemId: string,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.removeItem(
      this.session(sessionId),
      itemId,
      parseLocale(lang),
    );
  }

  @Delete()
  clear(@Headers('x-session-id') sessionId: string | undefined) {
    return this.cartService.clear(this.session(sessionId));
  }
}
