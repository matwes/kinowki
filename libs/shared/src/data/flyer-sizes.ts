import type { CreateFlyerSizeDto, FlyerSizeDto } from '../models/flyer-size.dto';

export function parseFlyerSizeFilter(value: string | null): string | undefined {
  if (value === 'a6' || value === 'smaller' || value === 'larger' || value === 'unknown') return value;
  return value && /^[a-f0-9]{24}$/i.test(value) ? value.toLowerCase() : undefined;
}

export function compareFlyerSizes(a: FlyerSizeDto, b: FlyerSizeDto) {
  return (
    Number(b.isDefault) - Number(a.isDefault) ||
    Number(!a.name) - Number(!b.name) ||
    a.width - b.width ||
    a.height - b.height
  );
}

export function compareFlyerDimensions(a: CreateFlyerSizeDto, b: CreateFlyerSizeDto) {
  return a.height - b.height || a.width - b.width;
}

// The catalogue uses millimetres, rounded to 5 mm, with the shorter side first.
export function normalizeFlyerSize(width: number, height: number) {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  return { width: Math.round(short / 5) * 5, height: Math.round(long / 5) * 5 };
}

export function flyerSizeGroup(width: number, height: number) {
  const size = normalizeFlyerSize(width, height);
  const difference = compareFlyerDimensions(size, { width: 105, height: 150 });
  return difference < 0 ? 'smaller' : difference > 0 ? 'larger' : 'a6';
}

export function flyerSizeLabel({ width, height, name }: CreateFlyerSizeDto) {
  return name?.trim() || `${width / 10}×${height / 10} cm`;
}
