export interface HomeCoverDto {
  filmId: string;
  title: string;
  date: string;
  image: string;
  note?: string;
}

export interface HomeDto {
  stats: { films: number; flyers: number; distributors: number; users: number };
  premieres: HomeCoverDto[];
  latest: HomeCoverDto[];
}
