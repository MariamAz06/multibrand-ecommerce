import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const trimStr = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto {
  @Transform(trimStr)
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @Transform(trimStr)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nom!: string;

  @IsOptional()
  @Transform(trimStr)
  @ValidateIf((_o, v) => v !== undefined && v !== '')
  @IsString()
  @MinLength(8)
  @MaxLength(30)
  telephone?: string;
}

export class LoginDto {
  @Transform(trimStr)
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trimStr)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nom?: string;

  /** Chaîne vide ou `null` = supprimer le numéro de téléphone enregistré */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === null ? '' : typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_o, v) => v !== undefined && v !== '')
  @IsString()
  @MinLength(8)
  @MaxLength(30)
  telephone?: string;
}

export class ForgotPasswordDto {
  @Transform(trimStr)
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  lang?: string;
}

export class ResetPasswordDto {
  @Transform(trimStr)
  @IsString()
  @MinLength(20)
  @MaxLength(256)
  token!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;
}
