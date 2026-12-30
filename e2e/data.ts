import type {
  SmallFlyerDto,
  ExchangeCollectorDto,
  ExchangeFlyerDto,
  FlyerPassportDto,
  FlyerSizeDto,
  FilmWithReleasesDto,
  HomeDto,
  LargeFlyerDto,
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
  colorFlyerTiles: true,
};

export const partner = { _id: 'b'.repeat(24), name: 'Olek', email: 'olek@example.test' };
export const collectors: ExchangeCollectorDto[] = [
  {
    ...partner,
    incoming: 2,
    outgoing: 1,
    recentlyActive: true,
    haveTotal: 7,
    wantTotal: 5,
    tradeTotal: 4,
    otherTotals: { unmarked: 1234, unwanted: 8 },
  },
  {
    ...user,
    incoming: 0,
    outgoing: 0,
    recentlyActive: true,
    haveTotal: 11,
    wantTotal: 3,
    tradeTotal: 6,
    otherTotals: { unmarked: 1240, unwanted: 0 },
  },
];

export const sizeIds = {
  a6: '6a23d4b78f41bd692eac3f17',
  a5: '6a23d4b78f41bd692eac3f18',
  card: '6a23d4b78f41bd692eac3f1a',
};

export const sizes: FlyerSizeDto[] = [
  { _id: sizeIds.a6, width: 105, height: 150, name: 'A6', isDefault: true, revision: 0 },
  { _id: sizeIds.a5, width: 150, height: 210, name: 'A5', isDefault: false, revision: 1 },
  { _id: '6a23d4b78f41bd692eac3f19', width: 210, height: 295, name: 'A4', isDefault: false, revision: 0 },
  { _id: sizeIds.card, width: 60, height: 90, isDefault: false, revision: 0 },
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

const card: SmallFlyerDto = {
  _id: 'f'.repeat(24),
  orientation: 0,
  images: [{ original: '/scan.jpg', thumbnail: '/thumb.jpg' }],
  have: [partner._id],
  trade: [],
  want: [],
};

export const releases: ReleaseWithFlyersDto[] = links.map((row) => ({
  ...row,
  film: { ...movie, genres: [5] },
  flyers: [card],
}));
export const film: FilmWithReleasesDto = {
  ...movie,
  revision: 5,
  firstLetter: 'K',
  genres: [5],
  flyerCount: 1,
  releases: links.map((row) => ({ ...row, film: movie._id, flyers: [card] })),
};
export const passport: FlyerPassportDto = {
  _id: card._id,
  kind: 1,
  orientation: card.orientation,
  tags: [],
  releases: links.map(({ _id, date, distributors, releaseType }) => ({
    _id,
    date,
    distributors,
    releaseType,
    film: { ...movie, genres: [6, 36], imdb: 86879 },
  })),
};
export const offer: ExchangeFlyerDto = {
  ...card,
  sortDate: dates[0],
  releases: links.map(({ _id, date }) => ({ _id, date, film: { _id: movie._id, title: movie.title } })),
};
export const flyer: LargeFlyerDto = {
  ...card,
  ...passport,
  revision: 3,
  filterName: movie.title,
};

export const home: HomeDto = {
  stats: { films: 9803, flyers: 9128, distributors: 250, users: 47 },
  premieres: Array.from({ length: 10 }, (_, i) => ({
    filmId: String(i).repeat(24),
    title: 'Premiera ' + (i + 1),
    date: '2027-01-' + String(i + 1).padStart(2, '0'),
    image: '/cover-' + i + '.jpg',
  })),
  latest: ['first', 'second'].map((name) => ({
    filmId: film._id,
    title: film.title,
    date: '2026-12-21',
    image: '/' + name + '.jpg',
  })),
};
