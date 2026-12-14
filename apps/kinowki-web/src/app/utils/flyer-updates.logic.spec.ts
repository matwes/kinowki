import { Subject } from 'rxjs';
import type { CatalogFlyerDto, FilmWithReleasesDto, PageDto, SavedFlyerStatusDto } from '@kinowki/shared';

import { updateFilm, updateFlyer, withFlyerUpdates } from './flyer-updates';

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
      title: 'Film',
      firstLetter: 'F',
      year: 2026,
      genres: [],
      flyerCount: 3,
      releases: ['a', 'b', 'c'].map((_id) => ({
        _id,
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
    const pages = new Subject<PageDto<CatalogFlyerDto>>();
    const changes = new Subject<SavedFlyerStatusDto>();
    const results: PageDto<CatalogFlyerDto>[] = [];
    const subscription = pages
      .pipe(withFlyerUpdates<CatalogFlyerDto>(changes, updateFlyer))
      .subscribe((page) => results.push(page));
    pages.next({ data: [flyer], totalRecords: 2 });
    changes.next(saved);
    changes.next({ ...saved, data: { ...saved.data, note: 'new' } });
    expect(results[1].data[0].userFlyer?.note).toBe('mine');
    expect(results[2].data[0].userFlyer?.note).toBe('new');
    const next = { data: [{ ...flyer, _id: 'another' }], totalRecords: 2 };
    pages.next(next);
    changes.next(saved);
    expect(results).toHaveLength(5);
    expect(results[4]).toEqual(next);
    subscription.unsubscribe();
  });
});
