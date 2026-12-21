import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export const USER_ROLES = ['client', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

@Schema({ _id: false })
export class UserAddress {
  @Prop({ type: String, required: true, trim: true })
  label!: string;

  @Prop({ type: String, required: true, trim: true })
  adresse!: string;

  @Prop({ type: String, required: true, trim: true })
  gouvernorat!: string;

  @Prop({ type: String, trim: true })
  telephone?: string;

  @Prop({ type: Boolean, default: false })
  isDefault!: boolean;
}

export const UserAddressSchema = SchemaFactory.createForClass(UserAddress);

@Schema({ _id: false })
export class LoyaltyEntry {
  /** + gain, - utilisation */
  @Prop({ type: Number, required: true })
  delta!: number;

  @Prop({ type: String, enum: ['earn', 'redeem', 'refund', 'adjust'], required: true })
  type!: 'earn' | 'redeem' | 'refund' | 'adjust';

  @Prop({ type: String })
  numero?: string;

  @Prop({ type: Date, default: Date.now })
  at!: Date;
}

export const LoyaltyEntrySchema = SchemaFactory.createForClass(LoyaltyEntry);

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ type: String, required: true })
  passwordHash!: string;

  @Prop({ type: String, required: true, trim: true })
  nom!: string;

  @Prop({ type: String, trim: true })
  telephone?: string;

  @Prop({ type: String, enum: USER_ROLES, default: 'client' })
  role!: UserRole;

  @Prop({ type: [UserAddressSchema], default: [] })
  adresses!: UserAddress[];

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Product' }], default: [] })
  favoris!: Types.ObjectId[];

  /** Compte actif (false = bloqué par un admin) */
  @Prop({ type: Boolean, default: true })
  actif!: boolean;

  /** Solde de points de fidélité */
  @Prop({ type: Number, default: 0, min: 0 })
  pointsFidelite!: number;

  @Prop({ type: [LoyaltyEntrySchema], default: [] })
  fideliteHistorique!: LoyaltyEntry[];

  @Prop({ type: String })
  resetTokenHash?: string;

  @Prop({ type: Date })
  resetTokenExpires?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
