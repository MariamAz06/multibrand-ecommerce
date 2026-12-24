import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { GOVERNORATES } from '../shipping.js';

export class CreateOrderItemDto {
  @IsMongoId()
  productId!: string;

  @IsString()
  variantSku!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantite!: number;
}

export class CreateOrderGuestDto {
  @IsString()
  @MinLength(2)
  nom!: string;

  @IsString()
  @MinLength(8)
  telephone!: string;

  @IsString()
  @MinLength(5)
  adresse!: string;

  @IsIn(GOVERNORATES)
  gouvernorat!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateOrderDto {
  @ValidateNested()
  @Type(() => CreateOrderGuestDto)
  invite!: CreateOrderGuestDto;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];

  @IsOptional()
  @IsString()
  lang?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @IsIn(['cod', 'online'])
  paiement?: 'cod' | 'online';

  /** Points de fidélité à utiliser (utilisateur connecté) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pointsUtilises?: number;
}

export class QuoteOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];

  @IsOptional()
  @IsIn(GOVERNORATES)
  gouvernorat?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  pointsUtilises?: number;
}

export class CancelOrderDto {
  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsString()
  motif?: string;
}
