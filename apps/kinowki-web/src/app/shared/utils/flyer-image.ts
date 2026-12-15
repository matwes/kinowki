import type { ImageDto } from '@kinowki/shared';

import { environment } from '../../../environments/environment';

export function flyerImage({ original, thumbnail }: ImageDto): ImageDto {
  return {
    original: original && original !== 'blank' ? environment.cdnUrl + original : original,
    thumbnail: thumbnail ? environment.cdnUrl + thumbnail : undefined,
  };
}
