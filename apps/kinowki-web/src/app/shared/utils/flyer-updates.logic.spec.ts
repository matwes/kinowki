import type { CatalogFlyerDto, FilmWithReleasesDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { applyFlyerUpdate, updateFilm, updateFlyer } from './flyer-updates';

const flyer: CatalogFlyerDto = {
  _id: 'shared',
  sortDate: '2026-03-01',
  sortName: 'Flyer',
  releases: ['a', 'b'],
  kind: 1,
  images: [],
  tags: [],
  have: [],
  trade: ['me'],
  want: ['other'],
};
const saved: SavedFlyerStatusDto = {
  data: { _id: 'status', user: 'me', flyer: flyer._id, flyerName: 'Flyer', status: 0, note: 'mine' },
  statuses: { have: ['me'], trade: [], want: ['other'] },
};

describe('Local flyer updates', () => {
  it('updates all occurrences while keeping unrelated objects and counts intact', () => {
    const other = { ...flyer, _id: 'other' };
    const film: FilmWithReleasesDto = {
      _id: 'film',
      revision: 0,
      title: 'Film',
      firstLetter: 'F',
      year: 2026,
      genres: [],
      flyerCount: 3,
      releases: ['a', 'b', 'c'].map((_id) => ({
        _id,
        revision: 0,
        film: 'film',
        date: '2026-03-01',
        releaseType: 1,
        distributors: [],
        flyers: [_id === 'c' ? other : flyer],
      })),
    };
    const updated = updateFilm(film, saved);
    expect(updated.flyerCount).toBe(3);
    for (const release of updated.releases.slice(0, 2)) {
      expect(release.flyers[0]).toEqual({ ...flyer, ...saved.statuses, userFlyer: saved.data });
    }
    expect(updated.releases[2]).toBe(film.releases[2]);
    expect(film.releases[0].flyers[0].trade).toEqual(['me']);
    expect(updateFilm({ ...film, releases: [film.releases[2]] }, saved).releases[0]).toBe(film.releases[2]);
  });

  it('applies consecutive notes to the current page and starts again on navigation', () => {
    const current = [flyer];
    const first = applyFlyerUpdate(current, saved, updateFlyer);
    const second = applyFlyerUpdate(first, { ...saved, data: { ...saved.data, note: 'new' } }, updateFlyer);
    expect(current[0].userFlyer).toBeUndefined();
    expect(first[0].userFlyer?.note).toBe('mine');
    expect(second[0].userFlyer?.note).toBe('new');

    const next = [{ ...flyer, _id: 'another' }];
    expect(applyFlyerUpdate(next, saved, updateFlyer)).toBe(next);
  });
});
