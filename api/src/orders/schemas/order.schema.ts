import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;

export const ORDER_STATUSES = [
  'en_attente',
  'confirmee',
  'expediee',
  'livree',
  'annulee',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

@Schema({ _id: false })
export class OrderItem {
  @Prop({ type: Types.ObjectId, ref: 'Product' })
  productId?: Types.ObjectId;

  @Prop({ type: String, required: true })
  titre!: string;

  @Prop({ type: String, required: true })
  slug!: string;

  @Prop({ type: String, required: true })
  variantSku!: string;

  @Prop({ type: String, required: true })
  taille!: string;

  @Prop({ type: String, required: true })
  couleur!: string;

  @Prop({ type: Number, required: true, min: 0 })
  prix!: number;

  @Prop({ type: Number, required: true, min: 1 })
  quantite!: number;

  @Prop({ type: String })
  image?: string;
}

export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

@Schema({ _id: false })
export class OrderGuest {
  @Prop({ type: String, required: true, trim: true })
  nom!: string;

  @Prop({ type: String, required: true, trim: true })
  telephone!: string;

  @Prop({ type: String, required: true, trim: true })
  adresse!: string;

  @Prop({ type: String, required: true, trim: true })
  gouvernorat!: string;

  @Prop({ type: String, trim: true })
  email?: string;

  @Prop({ type: String, trim: true })
  notes?: string;
}

export const OrderGuestSchema = SchemaFactory.createForClass(OrderGuest);

@Schema({ _id: false })
export class OrderStatusEvent {
  @Prop({ type: String, required: true, enum: ORDER_STATUSES })
  statut!: OrderStatus;

  @Prop({ type: Date, default: Date.now })
  at!: Date;

  @Prop({ type: String })
  note?: string;
}

export const OrderStatusEventSchema =
  SchemaFactory.createForClass(OrderStatusEvent);

@Schema({ timestamps: true, collection: 'orders' })
export class Order {
  @Prop({ type: String, required: true, unique: true })
  numero!: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  userId?: Types.ObjectId;

  @Prop({ type: OrderGuestSchema, required: true })
  invite!: OrderGuest;

  @Prop({ type: [OrderItemSchema], required: true })
  items!: OrderItem[];

  @Prop({ type: Number, required: true, min: 0 })
  sousTotal!: number;

  @Prop({ type: Number, required: true, min: 0 })
  fraisLivraison!: number;

  @Prop({ type: Number, required: true, min: 0 })
  total!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  remise!: number;

  @Prop({ type: String, trim: true })
  couponCode?: string;

  @Prop({ type: String, default: 'cod', enum: ['cod', 'online'] })
  paiement!: string;

  @Prop({ type: String, enum: ['pending', 'paid', 'failed', 'refunded'] })
  paiementStatut?: string;

  @Prop({ type: String })
  paiementRef?: string;

  @Prop({ type: String, required: true, enum: ORDER_STATUSES })
  statut!: OrderStatus;

  @Prop({ type: [OrderStatusEventSchema], default: [] })
  historiqueStatuts!: OrderStatusEvent[];

  @Prop({ type: String, default: 'standard' })
  modeLivraison!: string;

  /** Langue du client (emails) */
  @Prop({ type: String, default: 'fr' })
  lang!: string;

  /** Suivi d'expédition */
  @Prop({ type: String, trim: true })
  transporteur?: string;

  @Prop({ type: String, trim: true })
  suiviNumero?: string;

  /** Fidélité */
  @Prop({ type: Number, default: 0, min: 0 })
  pointsUtilises!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  remiseFidelite!: number;

  @Prop({ type: Number, default: 0, min: 0 })
  pointsGagnes!: number;

  @Prop({ type: Boolean, default: false })
  pointsCredites!: boolean;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

OrderSchema.index({ 'invite.telephone': 1, createdAt: -1 });
OrderSchema.index({ statut: 1 });
OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ createdAt: -1 });
