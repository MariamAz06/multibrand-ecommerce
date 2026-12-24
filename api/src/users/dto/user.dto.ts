import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { GOVERNORATES } from '../../orders/shipping.js';

const trimStr = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AddAddressDto {
  @Transform(trimStr)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  label!: string;

  @Transform(trimStr)
  @IsString()
  @MinLength(5)
  @MaxLength(300)
  adresse!: string;

  @Transform(trimStr)
  @IsString()
  @IsIn(GOVERNORATES)
  gouvernorat!: string;

  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @MaxLength(30)
  telephone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  label?: string;

  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @MinLength(5)
  @MaxLength(300)
  adresse?: string;

  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @IsIn(GOVERNORATES)
  gouvernorat?: string;

  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @MaxLength(30)
  telephone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
