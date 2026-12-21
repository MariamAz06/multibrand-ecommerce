import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  GENRES,
  PRODUCT_TYPES,
  type Genre,
  type ProductType,
} from '../../common/enums.js';
import type { LocalizedString } from '../../common/locale.js';
import { LocalizedStringSchema } from '../../common/localized-string.schema.js';

export type CategoryDocument = HydratedDocument<Category>;

@Schema({ timestamps: true, collection: 'categories' })
export class Category {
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

  @Prop({ type: String, required: true, enum: GENRES })
  genre!: Genre;

  @Prop({ type: String, required: true, enum: PRODUCT_TYPES })
  type!: ProductType;

  @Prop({ type: String, trim: true })
  sousCategorie?: string;
}

export const CategorySchema = SchemaFactory.createForClass(Category);

CategorySchema.index({ genre: 1, type: 1 });
