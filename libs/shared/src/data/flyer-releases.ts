import type { ReleaseLinkDto } from '../models/release.dto';

export function summarizeFlyerReleases<T extends Pick<ReleaseLinkDto, 'date' | 'film'>>(
  releases: readonly T[]
): { primary: T | undefined; filmCount: number } {
  if (releases.length <= 1) return { primary: releases[0], filmCount: releases[0]?.film ? 1 : 0 };

  const linked = releases.filter((release): release is T & { film: NonNullable<T['film']> } => !!release.film);
  const [primary] = linked.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.film.title.localeCompare(b.film.title, 'pl') ||
      a.film._id.localeCompare(b.film._id)
  );
  return { primary: primary ?? releases[0], filmCount: new Set(linked.map((release) => release.film._id)).size };
}
