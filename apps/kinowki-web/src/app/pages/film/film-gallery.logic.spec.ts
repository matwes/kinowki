import { stickerType, tattooType } from '@kinowki/shared';
import { galleryScans } from './film-gallery';

describe('galleryScans', () => {
  const front = { original: 'front.jpg' };
  const blank = { original: 'blank' };

  it.each([stickerType, tattooType])('keeps the only scan of type %i visible in every mode', (type) => {
    const flyer = { type, images: [front] };
    for (const side of ['front', 'both', 'back'] as const) {
      expect(galleryScans(flyer, side)).toEqual({ single: true, missingBack: false, images: [front] });
    }
  });

  it('respects an explicitly blank reverse even on a sticker', () => {
    const flyer = { type: stickerType, images: [front, blank] };
    expect(galleryScans(flyer, 'back')).toEqual({ single: false, missingBack: false, images: [blank] });
    expect(galleryScans(flyer, 'both').images).toEqual(flyer.images);
  });

  it('distinguishes an unknown reverse from a flyer without any scans', () => {
    const flyer = { images: [front] };
    expect(galleryScans(flyer, 'front').missingBack).toBe(false);
    expect(galleryScans(flyer, 'back')).toEqual({ single: false, missingBack: true, images: [] });
    expect(galleryScans(flyer, 'both')).toEqual({ single: false, missingBack: true, images: [front] });
    expect(galleryScans({ images: [] }, 'both')).toEqual({ single: false, missingBack: false, images: [] });
  });
});
