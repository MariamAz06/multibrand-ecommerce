import { Controller, Get, Param, Query } from '@nestjs/common';
import { LangQueryDto } from '../common/dto/lang-query.dto.js';
import { DEFAULT_LOCALE } from '../common/locale.js';
import { BrandsService } from './brands.service.js';

@Controller('brands')
export class BrandsController {
  constructor(private readonly brandsService: BrandsService) {}

  @Get()
  findAll(@Query() query: LangQueryDto) {
    return this.brandsService.findAll(query.lang ?? DEFAULT_LOCALE);
  }

  @Get(':slug')
  findBySlug(@Param('slug') slug: string, @Query() query: LangQueryDto) {
    return this.brandsService.findBySlug(slug, query.lang ?? DEFAULT_LOCALE);
  }
}
