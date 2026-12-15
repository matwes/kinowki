import type {
  CatalogFlyerDto,
  CollectorDto,
  FilmWithReleasesDto,
  FlyerWithStatusesDto,
  ReleaseWithFlyersDto,
  UserDto,
} from '@kinowki/shared';

export const user: UserDto = {
  _id: 'a'.repeat(24),
  name: 'Kasia',
  email: 'kasia@example.test',
  role: 'admin',
  isActive: true,
  city: 'Kraków',
};

export const partner = { _id: 'b'.repeat(24), name: 'Olek', email: 'olek@example.test' };
export const collectors: CollectorDto[] = [
  { ...partner, haveTotal: 7, wantTotal: 5, tradeTotal: 4 },
  { ...user, haveTotal: 11, wantTotal: 3, tradeTotal: 6 },
];

export const distributor = { revision: 0, _id: '7'.repeat(24), name: 'Dystrybucja' };
const movie = { _id: 'd'.repeat(24), title: 'Kino', year: 2026, originalTitle: 'Cinema' };
const dates = ['2026-12-01', '2026-12-02'];
const links = dates.map((date, index) => ({
  _id: String(index + 1).repeat(24),
  date,
  revision: 4,
  distributors: [distributor],
  releaseType: 1,
}));

const card: CatalogFlyerDto = {
  _id: 'f'.repeat(24),
  sortDate: dates[0],
  sortName: movie.title,
  kind: 1,
  orientation: 0,
  tags: [],
  images: [{ original: '/scan.jpg', thumbnail: '/thumb.jpg' }],
  have: [partner._id],
  trade: [],
  want: [],
  releases: links.map(({ _id }) => _id),
};

export const releases: ReleaseWithFlyersDto[] = links.map((row) => ({ ...row, film: movie, flyers: [card] }));
export const film: FilmWithReleasesDto = {
  ...movie,
  revision: 5,
  firstLetter: 'K',
  genres: [5],
  flyerCount: 1,
  releases: links.map((row) => ({ ...row, film: movie._id, flyers: [card] })),
};
export const flyer: FlyerWithStatusesDto = {
  ...card,
  revision: 3,
  filterName: movie.title,
  releases: links.map((row) => ({ ...row, film: movie })),
};
