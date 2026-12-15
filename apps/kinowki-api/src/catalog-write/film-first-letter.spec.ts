import { filmFirstLetter } from './film-first-letter';

describe('Film alphabet', () => {
  it.each([
    ['łowca', 'Ł'],
    ['Życie', 'Ż'],
    ['Świt', 'Ś'],
    ['Été', 'E'],
    ['Ćma', 'C'],
    ['12', '#'],
  ])('groups %s under %s', (title, letter) => {
    expect(filmFirstLetter(title)).toBe(letter);
  });
});
