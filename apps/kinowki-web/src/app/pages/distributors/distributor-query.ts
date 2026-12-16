import type { DistributorQueryDto } from '@kinowki/shared';
import { objectId, offset, readNamedQuery, writeNamedQuery, type QueryParams } from '../../shared/list/list-query';

interface DistributorQuery extends DistributorQueryDto {
  distributor?: string;
  releaseFirst: number;
}

export function readDistributorQuery(params: QueryParams): DistributorQuery {
  const distributor = objectId(params.get('dystrybutor'));
  const activity = params.get('aktywnosc');
  return {
    ...readNamedQuery(params),
    activity: activity === 'active' || activity === 'archive' ? activity : undefined,
    distributor,
    releaseFirst: distributor ? offset(params.get('premiery')) : 0,
  };
}

export function writeDistributorQuery(query: DistributorQuery) {
  return {
    ...writeNamedQuery(query),
    aktywnosc: query.activity,
    dystrybutor: query.distributor,
    premiery: (query.distributor && query.releaseFirst) || undefined,
  };
}
