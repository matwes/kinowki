import { flyerImages } from './flyer-images';

describe('Flyer scan paths', () => {
  it('uses the earliest date and preserves title selection order for both sides', () => {
    const prefix = '/2024/11/Zolc-Lodz-Test-Ete';
    expect(
      flyerImages([
        { _id: 'a', date: '2026-12-01', releaseType: 1, film: { title: 'Żółć. ŁÓDŹ – TEST!' } },
        { _id: 'b', date: '2024-11-00', releaseType: 1, film: { title: 'Été' } },
      ])
    ).toEqual([
      { original: prefix + '-Ulotka-1.jpg', thumbnail: prefix + '-Ulotka-1th.jpg' },
      { original: prefix + '-Ulotka-2.jpg', thumbnail: prefix + '-Ulotka-2th.jpg' },
    ]);
  });
});
