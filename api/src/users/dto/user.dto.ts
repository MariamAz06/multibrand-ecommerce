import {
  IsBoolean,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class AddAddressDto {
  @IsString()
  @MinLength(2)
  label!: string;

  @IsString()
  @MinLength(5)
  adresse!: string;

  @IsString()
  @MinLength(2)
  gouvernorat!: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  label?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  adresse?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  gouvernorat?: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
