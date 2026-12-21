import { Types } from 'mongoose';
import { UserFlyerStatus } from '@kinowki/shared';

import { toExchangeFlyer, toFlyerDetails, toFlyerPassport, toStoredFlyer } from './catalog-dto';

describe('Catalogue DTOs before HTTP serialization', () => {
  const film = {
    _id: new Types.ObjectId(),
    title: 'Film',
    year: 2026,
    imdb: 86879,
    filmweb: 12345,
    genres: [6, 36],
    description: 'private',
  };
  const tag = { _id: new Types.ObjectId(), name: 'Tag' };
  const distributor = { _id: new Types.ObjectId(), name: 'Studio' };
  const release = {
    _id: new Types.ObjectId(),
    film,
    date: '2026-01-00',
    releaseType: 1,
    distributors: [distributor],
  };
  const flyer = {
    _id: new Types.ObjectId(),
    createdAt: new Date('2026-02-01T10:00:00Z'),
    kind: 1,
    filterName: 'Film',
    sortName: 'Film',
    sortDate: release.date,
    size: null,
    tags: [tag],
    releases: [release],
    images: [],
  };
  const userFlyer = {
    _id: new Types.ObjectId(),
    user: new Types.ObjectId(),
    flyer: flyer._id,
    flyerName: '2026-01-00 Film',
    status: UserFlyerStatus.TRADE,
    note: null,
  };
  const joined = { ...flyer, have: [], trade: [userFlyer.user], want: [], userFlyer };

  it('converts plain references and timestamps while preserving explicitly cleared fields', () => {
    const row = { ...flyer, tags: [tag._id], releases: [release._id], __v: 1 };
    const stored = toStoredFlyer(row);
    expect(stored).toMatchObject({
      _id: String(flyer._id),
      tags: [String(tag._id)],
      releases: [String(release._id)],
      size: null,
      createdAt: '2026-02-01T10:00:00.000Z',
    });
    expect(stored).not.toHaveProperty('__v');
    expect(toStoredFlyer({ ...row, createdAt: undefined }).createdAt).toBeUndefined();
  });

  it('converts nested references and limits exchange data to its projection', () => {
    const detail = toFlyerDetails(joined);
    expect(detail).toMatchObject({
      tags: [{ _id: String(tag._id) }],
      releases: [
        {
          _id: String(release._id),
          film: { _id: String(film._id), title: 'Film', year: 2026 },
          distributors: [{ _id: String(distributor._id) }],
        },
      ],
      trade: [String(userFlyer.user)],
    });
    expect(detail.userFlyer).toEqual({
      _id: String(userFlyer._id),
      user: String(userFlyer.user),
      status: UserFlyerStatus.TRADE,
      note: null,
    });
    const passport = toFlyerPassport(joined);
    expect(passport.releases[0].film).toMatchObject({ imdb: film.imdb, filmweb: film.filmweb, genres: film.genres });
    expect(passport.releases[0].film).not.toHaveProperty('description');
    expect(passport.releases[0]).not.toHaveProperty('revision');
    expect(passport).not.toHaveProperty('userFlyer');
    expect(passport).not.toHaveProperty('images');
    expect(passport).not.toHaveProperty('filterName');
    const exchange = toExchangeFlyer(joined);
    expect(exchange).not.toHaveProperty('tags');
    expect(exchange).not.toHaveProperty('kind');
    expect(exchange).not.toHaveProperty('filterName');
    expect(exchange).not.toHaveProperty('createdAt');
    expect(exchange.releases[0].film).toEqual({ _id: String(film._id), title: 'Film' });
  });
});
