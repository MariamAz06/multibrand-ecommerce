import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import {
  GENRES,
  PRODUCT_TYPES,
  TRANCHES_AGE,
  type Genre,
  type ProductType,
  type TrancheAge,
} from '../../common/enums.js';
import type { LocalizedString } from '../../common/locale.js';
import { LocalizedStringSchema } from '../../common/localized-string.schema.js';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ _id: false })
export class ProductVariant {
  @Prop({ type: String, required: true, trim: true })
  taille!: string;

  @Prop({ type: String, required: true, trim: true })
  couleur!: string;

  @Prop({ type: Number, required: true, min: 0 })
  stock!: number;

  @Prop({ type: String, required: true, trim: true })
  sku!: string;
}

export const ProductVariantSchema = SchemaFactory.createForClass(ProductVariant);

@Schema({ timestamps: true, collection: 'products' })
export class Product {
  @Prop({ type: LocalizedStringSchema, required: true })
  titre!: LocalizedString;

  @Prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  })
  slug!: string;

  @Prop({ type: LocalizedStringSchema, required: true })
  description!: LocalizedString;

  @Prop({ type: Types.ObjectId, ref: 'Brand', required: true })
  brandId!: Types.ObjectId;

  /** Dénormalisé pour filtres / affichage rapide */
  @Prop({ type: String, required: true, lowercase: true, trim: true })
  brandSlug!: string;

  @Prop({ type: LocalizedStringSchema, required: true })
  brandNom!: LocalizedString;

  @Prop({ type: String, required: true, enum: GENRES })
  genre!: Genre;

  @Prop({ type: String, required: true, enum: PRODUCT_TYPES })
  type!: ProductType;

  @Prop({ type: String, trim: true })
  sousCategorie?: string;

  /** Prix en millimes (1 TND = 1000 millimes) */
  @Prop({ type: Number, required: true, min: 0 })
  prix!: number;

  @Prop({ type: Number, min: 0 })
  prixPromo?: number;

  @Prop({ type: [String], default: [] })
  images!: string[];

  @Prop({ type: [ProductVariantSchema], default: [] })
  variantes!: ProductVariant[];

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ type: String, enum: TRANCHES_AGE })
  trancheAge?: TrancheAge;

  @Prop({ type: Boolean, default: true })
  actif!: boolean;

  /** Dénormalisé depuis la marque : un produit d'une marque désactivée est masqué du catalogue. */
  @Prop({ type: Boolean, default: true })
  brandActif!: boolean;

  @Prop({ type: Number, default: 0, min: 0 })
  popularite!: number;

  /** Note moyenne (0-5) et nombre d'avis visibles — dénormalisés depuis `reviews` */
  @Prop({ type: Number, default: 0, min: 0, max: 5 })
  noteMoyenne!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  nbAvis!: number;
}

export const ProductSchema = SchemaFactory.createForClass(Product);

ProductSchema.index({ genre: 1, type: 1, createdAt: -1 });
ProductSchema.index({ brandId: 1, genre: 1, type: 1 });
ProductSchema.index({ brandSlug: 1 });
ProductSchema.index({ prix: 1 });
ProductSchema.index({
  'titre.fr': 'text',
  'titre.en': 'text',
  'brandNom.fr': 'text',
  tags: 'text',
});
