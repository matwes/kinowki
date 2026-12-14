import { SchemaTypes, type Types } from 'mongoose';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ versionKey: false })
export class RateLimit {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: [SchemaTypes.ObjectId], default: undefined })
  attempts!: Types.ObjectId[];

  @Prop({ required: true })
  expiresAt!: Date;
}

export const RateLimitSchema = SchemaFactory.createForClass(RateLimit).index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);
