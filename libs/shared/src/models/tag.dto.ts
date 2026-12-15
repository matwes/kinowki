export interface CreateTagDto {
  name: string;
}

export type UpdateTagDto = Partial<CreateTagDto>;

export interface TagDto extends CreateTagDto {
  _id: string;
}
