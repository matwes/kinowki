import {
  type FlyerMetadata,
  FlyerOrientation,
  type ReleaseOptionDto,
  type UpdateFlyerDto,
  flyerTypeMap,
  releaseTypeMap,
} from '@kinowki/shared';

export type FlyerAttributes = Pick<UpdateFlyerDto, 'kindNote' | 'note' | 'size' | 'orientation' | 'type'>;

export function generateFlyerMetadata(
  { kindNote, note, size, orientation, type }: FlyerAttributes,
  releases: readonly ReleaseOptionDto[],
  sizeLabels: ReadonlyMap<string, string>
): FlyerMetadata & { releases: string[] } {
  // YYYY-MM-00 denotes an unknown day and sorts before the first day of that month.
  const sorted = [...releases].sort(
    (a, b) => a.date.localeCompare(b.date) || a.film.title.localeCompare(b.film.title, 'pl')
  );
  const first = sorted[0];
  if (!first) throw new Error('Missing release for flyer metadata');
  const labels = [
    first.releaseType !== 1 && first.releaseType !== 5 && releaseTypeMap[first.releaseType],
    first.note,
    size && sizeLabels.get(size),
    orientation === FlyerOrientation.LANDSCAPE && 'pozioma',
    type && type !== 1 && type !== 14 && flyerTypeMap[type],
    kindNote,
    note,
  ].filter(Boolean);
  const title = sorted.map((r) => r.film.title).join(' | ');
  return {
    releases: sorted.map((r) => r._id),
    sortDate: first.date,
    sortName: labels.length ? title + ' [' + labels.join('] [') + ']' : title,
    filterName: [...sorted.flatMap((r) => [r.film.title, r.film.originalTitle, r.note]), kindNote, note]
      .filter(Boolean)
      .join(';'),
  };
}

export function flyerName({ sortName, sortDate }: Pick<FlyerMetadata, 'sortName' | 'sortDate'>) {
  return sortDate + ' ' + sortName;
}
