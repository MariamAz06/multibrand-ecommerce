import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt.guard.js';
import { DEFAULT_LOCALE, parseLocale } from '../common/locale.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto.js';
import { CartService } from './cart.service.js';

@Controller('cart')
@UseGuards(OptionalJwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  private session(sessionId?: string) {
    const id = sessionId?.trim();
    if (!id) {
      throw new BadRequestException({
        code: 'SESSION_REQUIRED',
        message: 'Header X-Session-Id requis',
      });
    }
    if (id.length > 100) {
      throw new BadRequestException({
        code: 'SESSION_INVALID',
        message: 'Header X-Session-Id invalide',
      });
    }
    return id;
  }

  private uid(user?: UserDocument) {
    return user ? String(user._id) : undefined;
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
    @CurrentUser() user: UserDocument | undefined,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.addItem(
      this.session(sessionId),
      dto,
      parseLocale(lang),
      this.uid(user),
    );
  }

  @Patch('items/:itemId')
  updateItem(
    @Headers('x-session-id') sessionId: string | undefined,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user: UserDocument | undefined,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.updateItem(
      this.session(sessionId),
      itemId,
      dto,
      parseLocale(lang),
      this.uid(user),
    );
  }

  @Delete('items/:itemId')
  removeItem(
    @Headers('x-session-id') sessionId: string | undefined,
    @Param('itemId') itemId: string,
    @CurrentUser() user: UserDocument | undefined,
    @Query('lang') lang?: string,
  ) {
    return this.cartService.removeItem(
      this.session(sessionId),
      itemId,
      parseLocale(lang),
      this.uid(user),
    );
  }

  @Delete()
  clear(
    @Headers('x-session-id') sessionId: string | undefined,
    @CurrentUser() user: UserDocument | undefined,
  ) {
    return this.cartService.clear(this.session(sessionId), this.uid(user));
  }
}
