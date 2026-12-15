import { genreMap, type FilmReleaseDto, type FilmReleaseInput, type SaveFilmDto } from '@kinowki/shared';
import { letters } from '../letters';

type ReleaseValue = Omit<FilmReleaseInput, 'date'> & { date: Date | null; noDay: boolean };
type FilmValue = Omit<SaveFilmDto, 'firstLetter' | 'year' | 'releases'> & {
  year: number | null;
  releases: ReleaseValue[];
};

function firstLetter(title: string) {
  const first = title.charAt(0).toUpperCase();
  if (letters.includes(first)) return first;
  const normalized = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return letters.includes(normalized) ? normalized : '#';
}

export function parseReleaseDate(value: string) {
  const noDay = value.endsWith('-00');
  const date = new Date((noDay ? value.slice(0, -2) + '01' : value) + 'T00:00:00');
  return { date, noDay };
}

export function releaseValue(release?: FilmReleaseDto) {
  return {
    _id: release?._id,
    ...(release ? parseReleaseDate(release.date) : { date: null, noDay: false }),
    distributors: release?.distributors.map((d) => d._id) ?? [],
    releaseType: release?.releaseType ?? 1,
    note: release?.note ?? '',
  };
}

export type ReleaseEditorValue = ReturnType<typeof releaseValue>;

export function filmPayload(
  value: FilmValue,
  originalReleases: Pick<FilmReleaseDto, '_id' | 'note'>[] = []
): SaveFilmDto | null {
  const { year } = value;
  const title = value.title.trim();
  if (!title || year === null) return null;
  // Only send an empty note when clearing one. Otherwise the server would regenerate flyer metadata.
  const hadNote = new Set(originalReleases.filter(({ note }) => note).map(({ _id }) => _id));
  const releases: FilmReleaseInput[] = [];
  for (const { _id, date, noDay, note, ...release } of value.releases) {
    if (!date || Number.isNaN(date.getTime())) return null;
    // Release dates are local calendar dates. 00 is a deliberately unspecified day.
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = noDay ? '00' : String(date.getDate()).padStart(2, '0');
    releases.push({
      ...(_id ? { _id } : {}),
      ...release,
      ...(note || (_id && hadNote.has(_id)) ? { note } : {}),
      date: `${date.getFullYear()}-${month}-${day}`,
    });
  }
  return {
    ...value,
    title,
    year,
    firstLetter: firstLetter(title),
    originalTitle: value.originalTitle?.trim(),
    genres: [...value.genres].sort((a, b) => genreMap[a].localeCompare(genreMap[b])),
    releases: releases.sort((a, b) => a.date.localeCompare(b.date)),
  };
}
