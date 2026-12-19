import type { PipelineStage } from 'mongoose';

// Count all matches before applying pagination and enrichment to the data branch.
export function pageFacet(data: PipelineStage.FacetPipelineStage[]): PipelineStage[] {
  return [
    { $facet: { data, count: [{ $count: 'total' }] } },
    { $project: { data: 1, totalRecords: { $ifNull: [{ $first: '$count.total' }, 0] } } },
  ];
}
