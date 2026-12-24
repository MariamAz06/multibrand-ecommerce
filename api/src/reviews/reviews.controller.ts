import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { UserDocument } from '../users/schemas/user.schema.js';
import {
  REVIEW_SORTS,
  ReviewsService,
  type ReviewSort,
} from './reviews.service.js';

export class UpsertReviewDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  note!: number;

  /** Chaîne vide = supprimer le titre existant */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(120)
  titre?: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  commentaire!: string;
}

export class ListReviewsQuery {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @IsIn(REVIEW_SORTS)
  sort?: ReviewSort;
}

@Controller('products/:slug/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Param('slug') slug: string, @Query() q: ListReviewsQuery) {
    return this.reviews.list(slug, q.cursor, q.limit ?? 10, q.sort);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  mine(@Param('slug') slug: string, @CurrentUser() user: UserDocument) {
    return this.reviews.mine(slug, String(user._id));
  }

  /** Crée ou modifie l'avis de l'utilisateur connecté (1 avis / produit). */
  @Put()
  @UseGuards(JwtAuthGuard)
  upsert(
    @Param('slug') slug: string,
    @CurrentUser() user: UserDocument,
    @Body() dto: UpsertReviewDto,
  ) {
    return this.reviews.upsert(slug, user, dto);
  }

  @Delete('mine')
  @UseGuards(JwtAuthGuard)
  removeOwn(@Param('slug') slug: string, @CurrentUser() user: UserDocument) {
    return this.reviews.removeOwn(slug, String(user._id));
  }
}
