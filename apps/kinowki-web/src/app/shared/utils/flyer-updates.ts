import type { SmallFlyerDto, FilmWithReleasesDto, FlyerStatusesDto, SavedFlyerStatusDto } from '@kinowki/shared';

type Update<T> = (item: T, saved: SavedFlyerStatusDto) => T;

// Copy only affected branches so other open controls and their notes survive a save.
export function applyFlyerUpdate<T>(data: T[], saved: SavedFlyerStatusDto, update: Update<T>): T[] {
  let changed: T[] | undefined;
  data.forEach((item, index) => {
    const next = update(item, saved);
    if (next === item) return;
    changed ??= data.slice();
    changed[index] = next;
  });
  return changed ?? data;
}

export function updateFlyer<T extends FlyerStatusesDto & { _id: string }>(
  flyer: T,
  { data, statuses }: SavedFlyerStatusDto
): T {
  return flyer._id === data.flyer
    ? { ...flyer, ...statuses, tradeOnlyCount: statuses.tradeOnlyCount, userFlyer: data }
    : flyer;
}

export function updateRelease<T extends { flyers: SmallFlyerDto[] }>(release: T, saved: SavedFlyerStatusDto): T {
  const flyers = applyFlyerUpdate(release.flyers, saved, updateFlyer);
  return flyers === release.flyers ? release : { ...release, flyers };
}

export function updateFilm<T extends FilmWithReleasesDto>(film: T, saved: SavedFlyerStatusDto): T {
  const releases = applyFlyerUpdate(film.releases, saved, updateRelease);
  return releases === film.releases ? film : { ...film, releases };
}
