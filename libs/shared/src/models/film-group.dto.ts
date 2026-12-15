export interface CreateFilmGroupDto {
  name: string;
}

export type UpdateFilmGroupDto = Partial<CreateFilmGroupDto>;

export interface FilmGroupDto extends CreateFilmGroupDto {
  _id: string;
}
