import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsString, Min } from 'class-validator';

export class AddCartItemDto {
  @IsMongoId()
  productId!: string;

  @IsString()
  variantSku!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantite = 1;
}

export class UpdateCartItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantite!: number;
}
