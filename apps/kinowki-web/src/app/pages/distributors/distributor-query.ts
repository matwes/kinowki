import type { NamedQueryDto } from '@kinowki/shared';
import {
  type Activity,
  objectId,
  offset,
  type QueryParams,
  readActivity,
  readNamedQuery,
  writeActivity,
  writeNamedQuery,
} from '../../shared/list/list-query';

interface DistributorQuery extends NamedQueryDto {
  activity: Activity;
  distributor?: string;
  releaseFirst: number;
}

export function readDistributorQuery(params: QueryParams): DistributorQuery {
  const distributor = objectId(params.get('dystrybutor'));
  return {
    ...readNamedQuery(params),
    activity: readActivity(params),
    distributor,
    releaseFirst: distributor ? offset(params.get('premiery')) : 0,
  };
}

export function writeDistributorQuery(query: DistributorQuery) {
  return {
    ...writeNamedQuery(query),
    aktywnosc: writeActivity(query.activity),
    dystrybutor: query.distributor,
    premiery: (query.distributor && query.releaseFirst) || undefined,
  };
}
