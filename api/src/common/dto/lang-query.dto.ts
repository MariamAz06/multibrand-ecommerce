import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import { LOCALES, parseLocale, type Locale } from '../locale.js';

export class LangQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() ? parseLocale(value) : undefined,
  )
  @IsIn([...LOCALES])
  lang?: Locale;
}
