import { recentReleaseLimit } from '@kinowki/shared';
import { flyerProbability } from './flyer-probability';

describe('Recent flyer statistics', () => {
  const distributor = { _id: '1', name: 'Studio' };

  it('distinguishes no history from a genuine zero', () => {
    expect(flyerProbability({ recent: [] })).toBeNull();
    expect(flyerProbability({ recent: [distributor] })).toBeNull();
    expect(flyerProbability({ recent: [{ ...distributor, pastReleasesCount: 0, flyerProbability: 0 }] })).toBeNull();
    expect(flyerProbability({ recent: [{ ...distributor, pastReleasesCount: 5, flyerProbability: 0 }] })?.percent).toBe(
      0
    );
  });

  it('recovers the exact number of releases with flyers from every floored percentage in the window', () => {
    for (let total = 1; total <= recentReleaseLimit; total++) {
      for (let count = 0; count <= total; count++) {
        const percent = Math.floor((count / total) * 100);
        const recent = [{ ...distributor, pastReleasesCount: total, flyerProbability: percent }];
        expect(flyerProbability({ recent })?.details[0]).toMatchObject({ count, total });
      }
    }
  });
});
