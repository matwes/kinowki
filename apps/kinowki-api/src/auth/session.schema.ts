import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type Types } from 'mongoose';

@Schema()
export class Session {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true, index: true })
  user!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash!: string;

  @Prop({ required: true })
  sessionVersion!: number;

  @Prop({ required: true })
  createdAt!: Date;

  @Prop({ required: true })
  lastActivityAt!: Date;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ required: true })
  absoluteExpiresAt!: Date;
}

export const SessionSchema = SchemaFactory.createForClass(Session).index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
