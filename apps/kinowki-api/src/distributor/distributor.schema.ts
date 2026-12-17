import type { DistributorStatsDto } from '@kinowki/shared';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type DistributorDocument = HydratedDocument<Distributor>;

@Schema()
export class Distributor implements DistributorStatsDto {
  @Prop({ type: Number, default: 0 })
  revision?: number;

  @Prop({ required: true, index: true, unique: true })
  name!: string;

  @Prop({ type: String })
  logo?: string | null;

  @Prop({ index: true, default: 0 })
  releasesCount!: number;

  @Prop({ default: 0 })
  pastReleasesCount!: number;

  @Prop({ default: 0 })
  pastReleasesWithFlyersCount!: number;

  @Prop({ default: 0 })
  pastReleasesWithFlyersPercent!: number;

  @Prop({ default: 0 })
  flyerProbability!: number;

  @Prop({ type: Number, default: null })
  firstYear!: number | null;

  @Prop({ type: Number, default: null })
  lastYear!: number | null;
}

export const DistributorSchema = SchemaFactory.createForClass(Distributor);
