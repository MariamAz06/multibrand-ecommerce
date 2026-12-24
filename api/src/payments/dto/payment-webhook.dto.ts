import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class PaymentWebhookDto {
  @IsString()
  @MaxLength(40)
  numero!: string;

  @IsIn(['paid', 'failed'])
  status!: 'paid' | 'failed';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ref?: string;
}
