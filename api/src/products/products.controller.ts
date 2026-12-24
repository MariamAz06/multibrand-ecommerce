import { Controller, Get, Param, Query } from '@nestjs/common';
import { DEFAULT_LOCALE, parseLocale } from '../common/locale.js';
import {
  QueryProductsDto,
  SearchProductsDto,
} from './dto/query-products.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findMany(@Query() query: QueryProductsDto) {
    return this.productsService.findMany(query);
  }

  @Get('facets')
  facets(@Query() query: QueryProductsDto) {
    return this.productsService.facets(query);
  }

  @Get('search')
  search(@Query() query: SearchProductsDto) {
    return this.productsService.search(query);
  }

  /** ?ids=a,b,c — produits « récemment consultés » */
  @Get('by-ids')
  findByIds(@Query('ids') ids?: string, @Query('lang') lang?: string) {
    return this.productsService.findByIds(
      (ids ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      parseLocale(lang),
    );
  }

  @Get(':slug/related')
  related(
    @Param('slug') slug: string,
    @Query('lang') lang?: string,
    @Query('limit') limit?: string,
  ) {
    const n = Math.min(Math.max(Number(limit) || 8, 1), 20);
    return this.productsService.related(slug, parseLocale(lang), n);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string, @Query('lang') lang?: string) {
    const locale =
      lang === 'en' || lang === 'ar' || lang === 'fr' ? lang : DEFAULT_LOCALE;
    return this.productsService.findBySlug(slug, locale);
  }
}
