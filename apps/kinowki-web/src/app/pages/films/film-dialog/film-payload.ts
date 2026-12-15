import { genreMap, type FilmReleaseInput, type SaveFilmDto } from '@kinowki/shared';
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

export function filmPayload(value: FilmValue): SaveFilmDto | null {
  const { year } = value;
  const title = value.title.trim();
  if (!title || year === null) return null;
  const releases: FilmReleaseInput[] = [];
  for (const { _id, date, noDay, ...release } of value.releases) {
    if (!date || Number.isNaN(date.getTime())) return null;
    // Release dates are local calendar dates. 00 is a deliberately unspecified day.
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = noDay ? '00' : String(date.getDate()).padStart(2, '0');
    releases.push({ ...(_id ? { _id } : {}), ...release, date: `${date.getFullYear()}-${month}-${day}` });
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
