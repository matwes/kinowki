import type { ImageDto } from '@kinowki/shared';

export const scan = { $type: 'string', $nin: ['', 'blank'] };

export function hasScan(images: readonly ImageDto[] | undefined) {
  return images?.some(({ original }) => !scan.$nin.includes(original)) ?? false;
}
