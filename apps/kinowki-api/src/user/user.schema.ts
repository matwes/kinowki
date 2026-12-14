import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema()
export class User {
  @Prop({ required: true, index: true, unique: true })
  name!: string;

  @Prop({ required: true, index: true, unique: true })
  email!: string;

  @Prop({ required: true, select: false })
  password!: string;

  @Prop()
  city?: string;

  @Prop({ required: true })
  role!: string;

  @Prop({ default: false })
  isActive?: boolean;

  @Prop({ type: Number, default: 0, select: false })
  sessionVersion!: number;

  @Prop({ select: false })
  resetPasswordToken?: string;

  @Prop({ select: false })
  resetPasswordExpires?: Date;

  @Prop({ type: Number, default: 0 })
  haveTotal?: number;

  @Prop({ type: Number, default: 0 })
  tradeTotal?: number;

  @Prop({ type: Number, default: 0 })
  wantTotal?: number;
}

export const UserSchema = SchemaFactory.createForClass(User);
