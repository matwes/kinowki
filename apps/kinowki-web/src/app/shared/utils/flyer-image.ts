import { FlyerOrientation, type ImageDto } from '@kinowki/shared';

import { environment } from '../../../environments/environment';

export type ScanSize = 'small' | 'medium' | 'large' | 'gallery' | 'passport';

export interface FlyerScan {
  original: string;
  src: string;
  fallback?: string;
  hasThumbnail: boolean;
}

const base = environment.cdnUrl + '/';

export function cdnImageUrl(path: string): string {
  return path.startsWith(base) ? path : base + path.replace(/^\/+/, '');
}

export function firstScan(images: readonly ImageDto[]): ImageDto | undefined {
  return images.find(({ original }) => original && original !== 'blank');
}

// Ignoring the small gap, equal sides occupy more area stacked when their
// width-to-height ratio exceeds that of the frame reserved for two A6 sides.
const frameRatio = 210 / 148;
const tieTolerance = frameRatio * 0.01;

export function shouldStackScans(ratio: number | null, orientation?: FlyerOrientation | null): boolean {
  // Keep the initial layout for near ties, including rounding in 256px previews.
  if (ratio === null || Math.abs(ratio - frameRatio) <= tieTolerance) {
    return orientation === FlyerOrientation.LANDSCAPE;
  }
  return ratio > frameRatio;
}

export function flyerImage({ original, thumbnail }: ImageDto, size: ScanSize): FlyerScan | null {
  if (!original || original === 'blank') return null;

  const full = cdnImageUrl(original);
  const standard = thumbnail ? cdnImageUrl(thumbnail) : full;
  const scan = { original: full, src: standard, hasThumbnail: !!thumbnail };
  if (size !== 'small' && size !== 'medium') return scan;

  // Match generate-mini.sh, keeping the query and fragment of the original scan.
  const mini = full.replace(/^([^?#]+)\.(?:jpe?g|png)(?=[?#]|$)/i, '$1.mini.webp');
  return mini === full ? scan : { ...scan, src: mini, fallback: standard };
}
