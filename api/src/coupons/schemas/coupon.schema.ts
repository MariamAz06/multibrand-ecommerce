import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type CouponDocument = HydratedDocument<Coupon>;

@Schema({ timestamps: true, collection: 'coupons' })
export class Coupon {
  @Prop({ type: String, required: true, unique: true, uppercase: true, trim: true })
  code!: string;

  @Prop({ type: String, enum: ['percent', 'fixed'], required: true })
  type!: 'percent' | 'fixed';

  /** percent: 0-100 ; fixed: millimes */
  @Prop({ type: Number, required: true, min: 0 })
  valeur!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  minSousTotal!: number;

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({ type: Number, default: 0, min: 0 })
  maxUses!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  usedCount!: number;

  @Prop({ type: Boolean, default: true })
  actif!: boolean;
}

export const CouponSchema = SchemaFactory.createForClass(Coupon);
