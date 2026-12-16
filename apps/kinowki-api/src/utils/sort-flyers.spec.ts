import { sortFlyers } from './sort-flyers';

describe('catalogue flyer order', () => {
  it('places chain editions after general editions and before limited editions, then sorts within each kind', () => {
    const flyers = [{ kind: 2, type: 1 }, { kind: 5, type: 3 }, { kind: 1 }, { kind: 5, type: 2 }];

    expect(flyers.sort(sortFlyers(new Map()))).toEqual([
      { kind: 1 },
      { kind: 5, type: 2 },
      { kind: 5, type: 3 },
      { kind: 2, type: 1 },
    ]);
  });
});
