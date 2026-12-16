import { flyerSizeGroup } from '@kinowki/shared';

const groupLabels = { smaller: 'Mniejsza od A6', a6: 'A6', larger: 'Większa od A6' };

export function sizeGroupLabel({ width, height }: { width: number; height: number }) {
  return groupLabels[flyerSizeGroup(width, height)];
}
