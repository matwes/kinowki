import type { ImageDto, ReleaseOptionDto } from '@kinowki/shared';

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

export function flyerImages(releases: ReleaseOptionDto[]): ImageDto[] {
  let link = '';
  if (releases.length) {
    const oldest = releases.reduce((a, b) => (a.date < b.date ? a : b));
    const [year, month] = oldest.date.split('-');
    const titles = releases.map((release) => normalizeTitle(release.film.title)).join('-');
    link = `/${year}/${month}/${titles}`;
  }
  return [1, 2].map((side) => ({
    original: `${link}-Ulotka-${side}.jpg`,
    thumbnail: `${link}-Ulotka-${side}th.jpg`,
  }));
}
