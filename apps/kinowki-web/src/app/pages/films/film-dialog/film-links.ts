export const filmSites = [
  { key: 'imdb', label: 'IMDb', search: 'Szukaj w IMDb' },
  { key: 'filmweb', label: 'Filmweb', search: 'Szukaj w Filmwebie' },
] as const;

export type FilmSite = (typeof filmSites)[number]['key'];

function linkId(site: FilmSite, text: string) {
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return;
  }
  if (!['https:', 'http:'].includes(url.protocol)) return;
  if (site === 'imdb') {
    if (!/^(?:www\.|m\.)?imdb\.com$/i.test(url.hostname)) return;
    return /^\/title\/tt(\d+)\/?$/i.exec(url.pathname)?.[1];
  }
  if (!/^(?:www\.|m\.)?filmweb\.pl$/i.test(url.hostname)) return;
  if (url.pathname === '/Film') return url.searchParams.get('id');
  return /^\/(?:film\/[^/]+-|entityLink\/film\/)(\d+)\/?$/.exec(url.pathname)?.[1];
}

export function filmId(site: FilmSite, input: string): number | null {
  const text = input.trim();
  if (!text) return null;
  const raw = site === 'imdb' ? text.replace(/^tt/i, '') : text;
  const digits = /^\d+$/.test(raw) ? raw : linkId(site, text);
  if (!digits || !/^\d+$/.test(digits)) return null;
  const id = Number(digits);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function filmSearchLinks(title: string, originalTitle: string, year: number | null) {
  const polish = title.trim();
  const original = originalTitle.trim();
  const query = (name: string) => encodeURIComponent([name, year].filter(Boolean).join(' '));
  return {
    imdb: 'https://www.imdb.com/find/?s=tt&q=' + query(original || polish),
    filmweb: 'https://www.filmweb.pl/films/search?q=' + query(polish || original),
  };
}
