import { optionalReverseTypes, type FilmReleaseDto, type GalleryFlyerDto } from '@kinowki/shared';

export type ScanSide = 'front' | 'back' | 'both';

export function galleryScans(flyer: Pick<GalleryFlyerDto, 'images' | 'type'>, side: ScanSide) {
  const { images, type } = flyer;
  const single = images.length === 1 && type != null && optionalReverseTypes.includes(type);
  const missingBack = !single && images.length === 1 && side !== 'front';
  const index = side === 'back' ? 1 : 0;
  const visible = single || side === 'both' ? images : images.slice(index, index + 1);
  return { single, missingBack, images: visible };
}

export interface Edition {
  flyer: GalleryFlyerDto;
  releases: FilmReleaseDto[];
}

// Keep every release date but show a shared flyer just once in a film's gallery.
export function filmEditions(releases: FilmReleaseDto<GalleryFlyerDto>[]) {
  const editions = new Map<string, Edition>();
  for (const release of releases) {
    for (const flyer of release.flyers) {
      const existing = editions.get(flyer._id);
      if (existing) existing.releases.push(release);
      else editions.set(flyer._id, { flyer, releases: [release] });
    }
  }
  return [...editions.values()];
}
