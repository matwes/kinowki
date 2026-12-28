import type { NamedQueryDto } from '@kinowki/shared';
import { readFlyerFilter } from '../../shared/list/flyer-filter';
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
  year?: number;
  withFlyers?: '1';
}

export function readDistributorQuery(params: QueryParams): DistributorQuery {
  const year = params.get('r');
  const distributor = objectId(params.get('dystrybutor'));
  return {
    ...readNamedQuery(params),
    activity: readActivity(params),
    distributor,
    year: distributor && year && /^[1-9]\d{3}$/.test(year) ? Number(year) : undefined,
    withFlyers: readFlyerFilter(params) ? '1' : undefined,
    releaseFirst: distributor ? offset(params.get('premiery')) : 0,
  };
}

export function writeDistributorQuery(query: DistributorQuery) {
  return {
    ...writeNamedQuery(query),
    aktywnosc: writeActivity(query.activity),
    dystrybutor: query.distributor,
    r: query.year,
    ulotki: query.distributor ? (query.withFlyers ?? '0') : undefined,
    premiery: (query.distributor && query.releaseFirst) || undefined,
  };
}
