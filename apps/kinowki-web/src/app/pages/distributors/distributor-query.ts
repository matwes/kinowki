import type { NamedQueryDto } from '@kinowki/shared';
import { objectId, offset, readNamedQuery, writeNamedQuery, type QueryParams } from '../../shared/list/list-query';

interface DistributorQuery extends NamedQueryDto {
  distributor?: string;
  releaseFirst: number;
}

export function readDistributorQuery(params: QueryParams): DistributorQuery {
  const distributor = objectId(params.get('dystrybutor'));
  return {
    ...readNamedQuery(params),
    distributor,
    releaseFirst: distributor ? offset(params.get('premiery')) : 0,
  };
}

export function writeDistributorQuery(query: DistributorQuery) {
  return {
    ...writeNamedQuery(query),
    dystrybutor: query.distributor,
    premiery: (query.distributor && query.releaseFirst) || undefined,
  };
}
