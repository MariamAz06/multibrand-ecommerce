import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { DEFAULT_LOCALE, parseLocale } from '../common/locale.js';
import { LoyaltyService } from '../loyalty/loyalty.service.js';
import type { UserDocument } from './schemas/user.schema.js';
import { AddAddressDto, UpdateAddressDto } from './dto/user.dto.js';
import { UsersService } from './users.service.js';

@Controller('users/me')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly loyaltyService: LoyaltyService,
  ) {}

  @Get('adresses')
  listAddresses(@CurrentUser() user: UserDocument) {
    return { adresses: user.adresses ?? [] };
  }

  @Post('adresses')
  addAddress(
    @CurrentUser() user: UserDocument,
    @Body() dto: AddAddressDto,
  ) {
    return this.usersService.addAddress(String(user._id), dto);
  }

  @Patch('adresses/:index')
  updateAddress(
    @CurrentUser() user: UserDocument,
    @Param('index', ParseIntPipe) index: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(String(user._id), index, dto);
  }

  @Delete('adresses/:index')
  removeAddress(
    @CurrentUser() user: UserDocument,
    @Param('index', ParseIntPipe) index: number,
  ) {
    return this.usersService.removeAddress(String(user._id), index);
  }

  @Get('fidelite')
  loyalty(@CurrentUser() user: UserDocument) {
    return this.loyaltyService.summary(String(user._id));
  }

  @Get('favoris')
  listFavorites(
    @CurrentUser() user: UserDocument,
    @Query('lang') lang?: string,
    @Headers('accept-language') acceptLang?: string,
  ) {
    return this.usersService.listFavorites(
      String(user._id),
      parseLocale(lang || acceptLang) || DEFAULT_LOCALE,
    );
  }

  @Post('favoris/:productId')
  toggleFavorite(
    @CurrentUser() user: UserDocument,
    @Param('productId') productId: string,
  ) {
    return this.usersService.toggleFavorite(String(user._id), productId);
  }
}
