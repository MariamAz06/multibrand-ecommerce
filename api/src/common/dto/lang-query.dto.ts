import { IsIn, IsOptional } from 'class-validator';
import { LOCALES, type Locale } from '../locale.js';

export class LangQueryDto {
  @IsOptional()
  @IsIn([...LOCALES])
  lang?: Locale;
}
