import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema()
export class Tag {
  @Prop({ type: Number, default: 0 })
  revision?: number;

  @Prop({ required: true, index: true })
  name!: string;
}

export const TagSchema = SchemaFactory.createForClass(Tag);
