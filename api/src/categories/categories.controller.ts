import { Controller, Get, Param, Query } from '@nestjs/common';
import { IsIn, IsOptional } from 'class-validator';
import {
  GENRES,
  PRODUCT_TYPES,
  type Genre,
  type ProductType,
} from '../common/enums.js';
import { LOCALES, DEFAULT_LOCALE, type Locale } from '../common/locale.js';
import { CategoriesService } from './categories.service.js';

class ListCategoriesQuery {
  @IsOptional()
  @IsIn([...LOCALES])
  lang?: Locale;

  @IsOptional()
  @IsIn([...GENRES])
  genre?: Genre;

  @IsOptional()
  @IsIn([...PRODUCT_TYPES])
  type?: ProductType;
}

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(@Query() query: ListCategoriesQuery) {
    return this.categoriesService.findAll(
      query.genre,
      query.type,
      query.lang ?? DEFAULT_LOCALE,
    );
  }

  @Get(':slug')
  findBySlug(
    @Param('slug') slug: string,
    @Query('lang') lang?: string,
  ) {
    const locale =
      lang === 'en' || lang === 'ar' || lang === 'fr' ? lang : DEFAULT_LOCALE;
    return this.categoriesService.findBySlug(slug, locale);
  }
}
