import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

@Schema()
export class Film {
  @Prop({ type: Number, default: 0 })
  revision?: number;

  @Prop({ type: Number, default: 0, min: 0 })
  flyerCount!: number;

  @Prop({ required: true })
  title!: string;

  @Prop({ type: String })
  originalTitle?: string | null;

  @Prop({ required: true })
  firstLetter!: string;

  @Prop({ required: true })
  year!: number;

  @Prop({ type: String })
  description?: string | null;

  @Prop({ required: true })
  genres!: number[];

  @Prop({ type: Number })
  imdb?: number | null;

  @Prop({ type: Number })
  filmweb?: number | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'FilmGroup' })
  group?: Types.ObjectId | null;
}

export const FilmSchema = SchemaFactory.createForClass(Film)
  .index({ firstLetter: 1 }, { unique: false, collation: { locale: 'pl', strength: 1 } })
  .index({ genres: 1 })
  .index({ group: 1 })
  .index({ imdb: 1 }, { unique: true, partialFilterExpression: { imdb: { $type: 'number' } } })
  .index({ filmweb: 1 }, { unique: true, partialFilterExpression: { filmweb: { $type: 'number' } } })
  .index({ title: 1, _id: 1 }, { collation: { locale: 'pl', strength: 1 } })
  .index(
    { title: 1, _id: 1, flyerCount: 1 },
    { collation: { locale: 'pl', strength: 1 }, partialFilterExpression: { flyerCount: { $gt: 0 } } }
  )
  .index({ title: 1 }, { unique: false, collation: { locale: 'pl', strength: 1 } });
