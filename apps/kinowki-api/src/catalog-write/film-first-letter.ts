import { filmLetters } from '@kinowki/shared';

export function filmFirstLetter(title: string) {
  const first = title.charAt(0).toUpperCase();
  if (filmLetters.includes(first)) return first;
  const normalized = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return filmLetters.includes(normalized) ? normalized : '#';
}
