import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ORDER_STATUSES } from '../../orders/schemas/order.schema.js';

export class LocalizedDto {
  @IsString()
  fr!: string;

  @IsString()
  en!: string;

  @IsString()
  ar!: string;
}

export class VariantDto {
  @IsString()
  taille!: string;

  @IsString()
  couleur!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock!: number;

  @IsString()
  sku!: string;
}

export class CreateProductAdminDto {
  @ValidateNested()
  @Type(() => LocalizedDto)
  titre!: LocalizedDto;

  @IsString()
  @MinLength(2)
  slug!: string;

  @ValidateNested()
  @Type(() => LocalizedDto)
  description!: LocalizedDto;

  @IsMongoId()
  brandId!: string;

  @IsIn(['femme', 'homme', 'enfant'])
  genre!: 'femme' | 'homme' | 'enfant';

  @IsIn(['vetements', 'chaussures', 'accessoires'])
  type!: 'vetements' | 'chaussures' | 'accessoires';

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixPromo?: number;

  @IsArray()
  @IsString({ each: true })
  images!: string[];

  @IsArray()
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
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prix?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  prixPromo?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => VariantDto)
  variantes?: VariantDto[];

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class UpdateOrderStatusDto {
  @IsIn([...ORDER_STATUSES])
  statut!: (typeof ORDER_STATUSES)[number];

  @IsOptional()
  @IsString()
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

export class UpdateCouponDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  code?: string;

  @IsOptional()
  @IsIn(['percent', 'fixed'])
  type?: 'percent' | 'fixed';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  valeur?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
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

  /** chaîne ISO, ou chaîne vide pour retirer la date d'expiration */
  @IsOptional()
  @IsString()
  expiresAt?: string;
}

export class CreateBrandDto {
  @ValidateNested()
  @Type(() => LocalizedDto)
  nom!: LocalizedDto;

  /** Généré depuis le nom (fr) s'il est omis */
  @IsOptional()
  @IsString()
  @MinLength(2)
  slug?: string;

  @ValidateNested()
  @Type(() => LocalizedDto)
  description!: LocalizedDto;

  @IsOptional()
  @IsString()
  logo?: string;

  @IsOptional()
  @IsString()
  coverImage?: string;

  @IsOptional()
  @IsString()
  paysOrigine?: string;

  @IsOptional()
  @IsString()
  siteOfficiel?: string;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

export class UpdateBrandDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  nom?: LocalizedDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedDto)
  description?: LocalizedDto;

  @IsOptional()
  @IsString()
  logo?: string;

  @IsOptional()
  @IsString()
  coverImage?: string;

  @IsOptional()
  @IsString()
  paysOrigine?: string;

  @IsOptional()
  @IsString()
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
  ajustementPoints?: number;
}

export class SetReviewVisibleDto {
  @IsBoolean()
  visible!: boolean;
}

export class CreateCouponDto {
  @IsString()
  @MinLength(3)
  code!: string;

  @IsIn(['percent', 'fixed'])
  type!: 'percent' | 'fixed';

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  valeur!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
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
  @IsString()
  expiresAt?: string;
}
