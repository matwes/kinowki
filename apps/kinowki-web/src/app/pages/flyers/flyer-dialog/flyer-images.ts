import type { ReleaseOptionDto } from '@kinowki/shared';

function normalizeTitle(title: string): string {
  return title
    .replace(/ł/gi, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('-');
}

export function flyerScanName(releases: ReleaseOptionDto[], side = 1) {
  const titles = releases.map((release) => normalizeTitle(release.film.title)).join('-');
  return `${titles}-Ulotka-${side}`;
}

export function flyerImages(releases: ReleaseOptionDto[]) {
  let directory = '';
  if (releases.length) {
    const oldest = releases.reduce((a, b) => (a.date < b.date ? a : b));
    const [year, month] = oldest.date.split('-');
    directory = `/${year}/${month}/`;
  }
  return [1, 2].map((side) => {
    const path = directory + flyerScanName(releases, side);
    return { original: path + '.jpg', thumbnail: path + 'th.jpg' };
  });
}
