import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

export type StockSubscriptionDocument = HydratedDocument<StockSubscription>;

/** « Prévenez-moi quand cette taille/couleur est de retour » */
@Schema({ timestamps: true, collection: 'stock_subscriptions' })
export class StockSubscription {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  productId!: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  variantSku!: string;

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ type: String, default: 'fr' })
  lang!: string;

  @Prop({ type: Date })
  notifiedAt?: Date;
}

export const StockSubscriptionSchema =
  SchemaFactory.createForClass(StockSubscription);

StockSubscriptionSchema.index(
  { productId: 1, variantSku: 1, email: 1 },
  { unique: true },
);
