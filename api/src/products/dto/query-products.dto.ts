import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import {
  GENRES,
  PRODUCT_SORTS,
  PRODUCT_TYPES,
  TRANCHES_AGE,
  type Genre,
  type ProductSort,
  type ProductType,
  type TrancheAge,
} from '../../common/enums.js';
import { LOCALES, type Locale } from '../../common/locale.js';

function toBool(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return undefined;
}

export class QueryProductsDto {
  @IsOptional()
  @IsIn([...LOCALES])
  lang?: Locale;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 20;

  @IsOptional()
  @IsIn(GENRES)
  genre?: Genre;

  @IsOptional()
  @IsIn(PRODUCT_TYPES)
  type?: ProductType;

  @IsOptional()
  @IsString()
  taille?: string;

  @IsOptional()
  @IsString()
  couleur?: string;

  /** Slug de marque (ex. maison-medina) */
  @IsOptional()
  @IsString()
  marque?: string;

  @IsOptional()
  @IsString()
  brandSlug?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  prixMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  prixMax?: number;

  @IsOptional()
  @Transform(({ value }) => toBool(value))
  @IsBoolean()
  promotion?: boolean;

  @IsOptional()
  @Transform(({ value }) => toBool(value))
  @IsBoolean()
  disponible?: boolean;

  @IsOptional()
  @IsIn(TRANCHES_AGE)
  trancheAge?: TrancheAge;

  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  tri: ProductSort = 'nouveautes';

  @IsOptional()
  @IsString()
  sousCategorie?: string;
}

export class SearchProductsDto {
  @IsOptional()
  @IsIn([...LOCALES])
  lang?: Locale;

  @IsString()
  q!: string;

  @IsOptional()
  @IsMongoId()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 20;
}
