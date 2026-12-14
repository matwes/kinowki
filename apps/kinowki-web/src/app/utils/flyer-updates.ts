import { type Observable, scan, startWith, switchMap } from 'rxjs';
import type {
  FilmWithReleasesDto,
  FlyerDisplayDto,
  PageDto,
  CatalogFlyerDto,
  SavedFlyerStatusDto,
} from '@kinowki/shared';

type Update<T> = (item: T, saved: SavedFlyerStatusDto) => T;

// Keep unrelated items stable so editing a note doesn't reset other open controls.
export function updateFlyer<T extends FlyerDisplayDto>(flyer: T, { data, statuses }: SavedFlyerStatusDto): T {
  return flyer._id === data.flyer ? { ...flyer, ...statuses, userFlyer: data } : flyer;
}

export function updateRelease<T extends { flyers: CatalogFlyerDto[] }>(release: T, saved: SavedFlyerStatusDto): T {
  if (!release.flyers.some((flyer) => flyer._id === saved.data.flyer)) return release;
  return { ...release, flyers: release.flyers.map((flyer) => updateFlyer(flyer, saved)) };
}

export function updateFilm(film: FilmWithReleasesDto, saved: SavedFlyerStatusDto): FilmWithReleasesDto {
  const releases = film.releases.map((release) => updateRelease(release, saved));
  return releases.some((release, i) => film.releases[i] !== release) ? { ...film, releases } : film;
}

// Start from the server's snapshot on each navigation, filter or page change.
export function withFlyerUpdates<T>(changes: Observable<SavedFlyerStatusDto>, update: Update<T>) {
  return <P extends PageDto<T>>(pages: Observable<P>) =>
    pages.pipe(
      switchMap((page) =>
        changes.pipe(
          scan((current, saved) => ({ ...current, data: current.data.map((item) => update(item, saved)) }), page),
          startWith(page)
        )
      )
    );
}
