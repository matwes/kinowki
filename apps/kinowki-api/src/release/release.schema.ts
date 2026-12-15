import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type ReleaseDocument = HydratedDocument<Release>;

@Schema()
export class Release {
  @Prop({ type: Number, default: 0 })
  revision?: number;

  @Prop({ required: true, index: true })
  date!: string;

  @Prop({ required: true, type: SchemaTypes.ObjectId, ref: 'Film' })
  film!: Types.ObjectId;

  @Prop({ required: true, type: [SchemaTypes.ObjectId], ref: 'Distributor' })
  distributors!: Types.ObjectId[];

  @Prop({ required: true })
  releaseType!: number;

  @Prop({ type: String })
  note?: string | null;
}

export const ReleaseSchema = SchemaFactory.createForClass(Release)
  .index({ film: 1, date: 1 })
  .index({ distributors: 1, date: -1 });
