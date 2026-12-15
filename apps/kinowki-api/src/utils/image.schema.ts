import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class Image {
  @Prop({ required: true })
  declare original: string;

  @Prop({ type: String })
  thumbnail?: string | null;
}

export const ImageSchema = SchemaFactory.createForClass(Image);
