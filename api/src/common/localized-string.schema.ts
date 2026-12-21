import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class LocalizedStringField {
  @Prop({ type: String, required: true, trim: true })
  fr!: string;

  @Prop({ type: String, trim: true })
  en?: string;

  @Prop({ type: String, trim: true })
  ar?: string;
}

export const LocalizedStringSchema = SchemaFactory.createForClass(
  LocalizedStringField,
);
