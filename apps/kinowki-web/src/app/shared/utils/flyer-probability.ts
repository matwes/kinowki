import { type DistributorDto, type DistributorSummaryDto, recentReleaseLimit } from '@kinowki/shared';

export type ProbabilitySource = { overall: DistributorDto } | { recent: DistributorSummaryDto };

export function flyerProbability(source: ProbabilitySource) {
  if ('overall' in source) {
    const {
      name,
      pastReleasesCount: total,
      pastReleasesWithFlyersCount: count,
      pastReleasesWithFlyersPercent: percent,
    } = source.overall;
    return total ? { name, percent, count, total } : null;
  }

  const { name, flyerProbability: percent, pastReleasesCount } = source.recent;
  if (!pastReleasesCount || percent === undefined) return null;

  const total = Math.min(pastReleasesCount, recentReleaseLimit);
  // For at most ten releases, flooring the percentage loses less than 0.1 of a release.
  const count = Math.round((percent * total) / 100);
  return { name, percent, count, total };
}
