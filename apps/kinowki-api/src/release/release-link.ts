import type { PipelineStage } from 'mongoose';

// Both highlights and exchanges link to a film by ID and title.
export const releaseLink: PipelineStage.FacetPipelineStage[] = [
  { $lookup: { from: 'films', localField: 'film', foreignField: '_id', as: 'film' } },
  { $project: { date: 1, 'film._id': 1, 'film.title': 1 } },
  { $set: { film: { $ifNull: [{ $first: '$film' }, null] } } },
];
