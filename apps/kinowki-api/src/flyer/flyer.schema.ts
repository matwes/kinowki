import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { Image, ImageSchema } from '../utils';

export type FlyerDocument = HydratedDocument<Flyer>;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Flyer {
  @Prop({ type: Number, default: 0 })
  revision?: number;

  @Prop({ required: true })
  declare sortName: string;

  @Prop({ required: true })
  declare sortDate: string;

  @Prop({ required: true })
  declare filterName: string;

  @Prop({ required: true, default: 1 })
  declare kind: number;

  @Prop({ type: String })
  kindNote?: string | null;

  @Prop({ type: Number })
  type?: number | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'FlyerSize' })
  size?: Types.ObjectId | null;

  @Prop({ type: Number })
  orientation?: number | null;

  @Prop({ required: true, type: [SchemaTypes.ObjectId], ref: 'Tag' })
  declare tags: Types.ObjectId[];

  @Prop({ type: String })
  note?: string | null;

  @Prop({ required: true, type: [SchemaTypes.ObjectId], ref: 'Release' })
  declare releases: Types.ObjectId[];

  @Prop({ type: [ImageSchema], default: [] })
  declare images: Image[];

  @Prop()
  createdAt?: Date;

  @Prop()
  highlight?: boolean;
}

export const FlyerSchema = SchemaFactory.createForClass(Flyer)
  .index({ createdAt: -1 })
  .index({ sortDate: -1 })
  .index({ sortName: 1 })
  .index({ filterName: 1 })
  .index({ kind: 1 })
  .index({ type: 1 })
  .index({ size: 1 })
  .index({ highlight: 1 })
  .index({ releases: 1 })
  .index({ tags: 1 });
