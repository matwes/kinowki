import { FlyerOrientation } from '@kinowki/shared';
import { environment } from '../../../environments/environment';
import { firstScan, flyerImage, shouldStackScans } from './flyer-image';

const cdn = environment.cdnUrl;

describe('Flyer scan URLs', () => {
  it('derives mini scans from original file names without changing directories or URL parameters', () => {
    const image = { original: '2026/01/A.B-Ulotka-1.JPEG?v=3#front', thumbnail: '/2026/01/customthv.jpg' };
    expect(flyerImage(image, 'medium')).toMatchObject({
      src: cdn + '/2026/01/A.B-Ulotka-1.mini.webp?v=3#front',
      fallback: cdn + '/2026/01/customthv.jpg',
      original: cdn + '/2026/01/A.B-Ulotka-1.JPEG?v=3#front',
    });
  });

  it('keeps already absolute CDN URLs and ignores file extensions inside query strings', () => {
    const original = cdn + '/2026/01/Poster.webp?ref=scan.jpg';
    expect(flyerImage({ original }, 'small')).toEqual({ original, src: original, hasThumbnail: false });
  });

  it('preserves a blank side in the grid and skips it when selecting a cover', () => {
    const blank = { original: 'blank' };
    const back = { original: '/2026/01/Poster.png' };
    expect(flyerImage(blank, 'small')).toBeNull();
    expect(firstScan([blank, back])).toEqual(back);
    expect(firstScan([blank])).toBeUndefined();
  });
});

describe('Flyer scan layout', () => {
  const { PORTRAIT, LANDSCAPE, SQUARE } = FlyerOrientation;

  it('uses the unfolded proportions even when the printed orientation is known', () => {
    expect(shouldStackScans(2800 / 1000, PORTRAIT)).toBe(true);
    expect(shouldStackScans(180 / 256, LANDSCAPE)).toBe(false);
    expect(shouldStackScans(1, SQUARE)).toBe(false);
    expect(shouldStackScans(1.2, LANDSCAPE)).toBe(false);
    expect(shouldStackScans(3, null)).toBe(true);
  });

  it('uses the printed orientation while loading and for near ties', () => {
    expect(shouldStackScans(null, LANDSCAPE)).toBe(true);
    expect(shouldStackScans(null, null)).toBe(false);
    expect(shouldStackScans(148 / 105, LANDSCAPE)).toBe(true);
    expect(shouldStackScans(256 / 180, PORTRAIT)).toBe(false);
  });
});
