import type { DistributorSummaryDto } from '@kinowki/shared';

export function flyerProbability(distributors: DistributorSummaryDto[]) {
  const total = distributors.reduce((sum, distributor) => sum + (distributor.flyerProbability ?? Number.NaN), 0);
  const average = distributors.length ? Math.floor(total / distributors.length) : 0;
  return {
    label: Number.isFinite(average) ? `${average}%` : '?',
    style: average < 30 ? 'low-probability' : average < 70 ? 'medium-probability' : 'high-probability',
  };
}
