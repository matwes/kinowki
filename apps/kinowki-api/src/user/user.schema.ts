import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { type UserRole, userRoles } from '@kinowki/shared';

export type UserDocument = HydratedDocument<User>;

@Schema()
export class User {
  @Prop({ required: true, index: true, unique: true })
  name!: string;

  @Prop({ required: true, index: true, unique: true })
  email!: string;

  @Prop({ required: true, select: false })
  password!: string;

  @Prop({ type: String })
  city?: string | null;

  @Prop({ default: true })
  colorFlyerTiles!: boolean;

  @Prop({ type: String, enum: userRoles, required: true })
  role!: UserRole;

  @Prop({ default: false })
  isActive?: boolean;

  @Prop({ default: false, select: false })
  activationPending?: boolean;

  @Prop({ type: Number, default: 0, select: false })
  sessionVersion!: number;

  @Prop({ select: false })
  resetPasswordToken?: string;

  @Prop({ select: false })
  resetPasswordExpires?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
