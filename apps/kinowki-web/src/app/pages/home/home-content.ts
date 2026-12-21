export const stats = [
  { key: 'films', label: 'filmów', icon: 'video', link: '/filmy' },
  { key: 'flyers', label: 'ulotek', icon: 'th-large', link: '/ulotki' },
  { key: 'distributors', label: 'dystrybutorów', icon: 'globe', link: '/dystrybutorzy' },
  { key: 'users', label: 'użytkowników', icon: 'users', link: null },
] as const;

export const sources = [
  { name: 'Filmweb', url: 'https://www.filmweb.pl' },
  { name: 'IMDb', url: 'https://www.imdb.com' },
  { name: 'KinoInfo', url: 'https://kinoinfo.pl' },
];
