import { type DistributorDto, type DistributorSummaryDto, recentReleaseLimit } from '@kinowki/shared';

export type ProbabilitySource = { overall: DistributorDto } | { recent: readonly DistributorSummaryDto[] };

function recentStats({ name, flyerProbability, pastReleasesCount }: DistributorSummaryDto) {
  if (!pastReleasesCount || flyerProbability === undefined) return { name, percent: null };

  const total = Math.min(pastReleasesCount, recentReleaseLimit);
  // For at most ten releases, flooring the percentage loses less than 0.1 of a release.
  const count = Math.round((flyerProbability * total) / 100);
  return { name, percent: flyerProbability, count, total };
}

export function flyerProbability(source: ProbabilitySource) {
  if ('overall' in source) {
    const {
      name,
      pastReleasesCount: total,
      pastReleasesWithFlyersCount: count,
      pastReleasesWithFlyersPercent: percent,
    } = source.overall;
    return total ? { percent, details: [{ name, count, total, percent }] } : null;
  }

  const details = source.recent.map(recentStats);
  const known = details.filter((item) => item.percent !== null);
  if (!known.length) return null;
  const percent = Math.floor(known.reduce((sum, item) => sum + item.percent, 0) / known.length);
  return { percent, details };
}
