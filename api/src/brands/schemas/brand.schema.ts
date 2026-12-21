import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { LocalizedStringSchema } from '../../common/localized-string.schema.js';
import type { LocalizedString } from '../../common/locale.js';

export type BrandDocument = HydratedDocument<Brand>;

@Schema({ timestamps: true, collection: 'brands' })
export class Brand {
  @Prop({ type: LocalizedStringSchema, required: true })
  nom!: LocalizedString;

  @Prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  slug!: string;

  @Prop({ type: String, trim: true })
  logo?: string;

  @Prop({ type: LocalizedStringSchema, required: true })
  description!: LocalizedString;

  @Prop({ type: String, trim: true })
  coverImage?: string;

  @Prop({ type: String, trim: true })
  paysOrigine?: string;

  @Prop({ type: String, trim: true })
  siteOfficiel?: string;

  @Prop({ type: Boolean, default: true })
  actif!: boolean;
}

export const BrandSchema = SchemaFactory.createForClass(Brand);
