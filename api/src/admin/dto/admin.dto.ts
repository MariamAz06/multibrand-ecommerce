import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { GENRES, PRODUCT_TYPES, TRANCHES_AGE } from '../../common/enums.js';
import { ORDER_STATUSES } from '../../orders/schemas/order.schema.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Taille max d'une image (data URL base64 comprise) — au-delà, mieux vaut une URL. */
const MAX_IMAGE_LENGTH = 1_500_000;
const SLUG_RX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class LocalizedDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  fr!: string;

  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  en!: string;

  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  ar!: string;
}

export class VariantDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  taille!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  couleur!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  stock!: number;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  sku!: string;
}

export class CreateProductAdminDto {
  @ValidateNested()
  @Type(() => LocalizedDto)
  titre!: LocalizedDto;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Matches(SLUG_RX, { message: 'slug invalide (a-z, 0-9, tirets)' })
  slug!: string;

  @ValidateNested()
  @Type(() => LocalizedDto)
  description!: LocalizedDto;

  @IsMongoId()
  brandId!: string;

  @IsIn([...GENRES])
  genre!: (typeof GENRES)[number];

  @IsIn([...PRODUCT_TYPES])
  type!: (typeof PRODUCT_TYPES)[number];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  sousCategorie?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @IsOptional()
  @IsIn([...TRANCHES_AGE])
  trancheAge?: (typeof TRANCHES_AGE)[number];

  /** Millimes, entier strictement positif */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  prix!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  prixPromo?: number;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(MAX_IMAGE_LENGTH, { each: true })
  images!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => VariantDto)
  variantes!: VariantDto[];

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class UpdateProductAdminDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  titre?: LocalizedDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  description?: LocalizedDto;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @Matches(SLUG_RX, { message: 'slug invalide (a-z, 0-9, tirets)' })
  slug?: string;

  @IsOptional()
  @IsMongoId()
  brandId?: string;

  @IsOptional()
  @IsIn([...GENRES])
  genre?: (typeof GENRES)[number];

  @IsOptional()
  @IsIn([...PRODUCT_TYPES])
  type?: (typeof PRODUCT_TYPES)[number];

  /** Chaîne vide pour retirer la sous-catégorie */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  sousCategorie?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  /** `null` pour retirer la tranche d'âge */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsIn([...TRANCHES_AGE])
  trancheAge?: (typeof TRANCHES_AGE)[number] | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  prix?: number;

  /** `null` pour retirer la promotion */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  prixPromo?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(MAX_IMAGE_LENGTH, { each: true })
  images?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => VariantDto)
  variantes?: VariantDto[];

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Ajustement atomique du stock d'une variante (+ réapprovisionnement, − correction). */
export class AdjustVariantStockDto {
  /** Nouvelle valeur absolue du stock */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  stock?: number;

  /** Variation relative (ex. +20 à la réception d'un colis) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-100_000)
  @Max(100_000)
  delta?: number;
}

export class UpdateOrderStatusDto {
  @IsIn([...ORDER_STATUSES])
  statut!: (typeof ORDER_STATUSES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  transporteur?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  suiviNumero?: string;
}

/** Valeur d'un coupon : pourcentage 1–100 ou montant fixe en millimes (vérifié dans le service). */
export class UpdateCouponDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  code?: string;

  @IsOptional()
  @IsIn(['percent', 'fixed'])
  type?: 'percent' | 'fixed';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  valeur?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minSousTotal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxUses?: number;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;

  /** Date ISO, ou chaîne vide / null pour retirer la date d'expiration */
  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsDateString()
  expiresAt?: string | null;
}

export class CreateBrandDto {
  @ValidateNested()
  @Type(() => LocalizedDto)
  nom!: LocalizedDto;

  /** Généré depuis le nom (fr) s'il est omis */
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  slug?: string;

  @ValidateNested()
  @Type(() => LocalizedDto)
  description!: LocalizedDto;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE_LENGTH)
  logo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE_LENGTH)
  coverImage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  paysOrigine?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  siteOfficiel?: string;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Les champs optionnels peuvent être vidés avec une chaîne vide. */
export class UpdateBrandDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  nom?: LocalizedDto;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  slug?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  description?: LocalizedDto;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE_LENGTH)
  logo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE_LENGTH)
  coverImage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  paysOrigine?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  siteOfficiel?: string;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class UpdateUserAdminDto {
  @IsOptional()
  @IsIn(['client', 'admin'])
  role?: 'client' | 'admin';

  @IsOptional()
  @IsBoolean()
  actif?: boolean;

  /** Ajustement manuel de points (positif ou négatif) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-100_000)
  @Max(100_000)
  ajustementPoints?: number;
}

export class SetReviewVisibleDto {
  @IsBoolean()
  visible!: boolean;
}

export class CreateCouponDto {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  code!: string;

  @IsIn(['percent', 'fixed'])
  type!: 'percent' | 'fixed';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  valeur!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minSousTotal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxUses?: number;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsDateString()
  expiresAt?: string | null;
}
