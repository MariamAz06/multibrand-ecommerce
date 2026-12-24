import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

export type ReviewDocument = HydratedDocument<Review>;

@Schema({ timestamps: true, collection: 'reviews' })
export class Review {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  productId!: Types.ObjectId;

  @Prop({ type: String, required: true })
  productSlug!: string;

  @Prop({ type: String })
  productTitre?: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  /** Nom affiché (prénom + initiale) */
  @Prop({ type: String, required: true, trim: true })
  auteur!: string;

  @Prop({ type: Number, required: true, min: 1, max: 5 })
  note!: number;

  @Prop({ type: String, trim: true, maxlength: 120 })
  titre?: string;

  @Prop({ type: String, required: true, trim: true, maxlength: 2000 })
  commentaire!: string;

  /** L'auteur a reçu une commande contenant ce produit */
  @Prop({ type: Boolean, default: false })
  verifie!: boolean;

  /** Modération : false = masqué */
  @Prop({ type: Boolean, default: true })
  visible!: boolean;
}

export const ReviewSchema = SchemaFactory.createForClass(Review);

ReviewSchema.index({ productId: 1, userId: 1 }, { unique: true });
ReviewSchema.index({ productId: 1, visible: 1, _id: -1 });
ReviewSchema.index({ productId: 1, visible: 1, note: -1, _id: -1 });
