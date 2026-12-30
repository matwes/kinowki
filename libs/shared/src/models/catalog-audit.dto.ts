import type { CatalogRecord } from './catalog.dto';
import type { PageParams } from './page.dto';

export const catalogChecks = [
  'scans',
  'hq',
  'size',
  'duplicates',
  'imdb',
  'filmweb',
  'genres',
  'releases',
  'logo',
  'mini',
] as const;
export type CatalogCheck = (typeof catalogChecks)[number];

export interface CatalogAuditQueryDto extends PageParams {
  check: CatalogCheck;
  year?: number;
}

export type CatalogIssueDto =
  | { kind: 'film'; _id: string; name: string; year: number; originalTitle?: string | null }
  | ({ kind: 'distributor'; name: string } & CatalogRecord)
  | { kind: 'flyer'; _id: string; name: string; date: string; paths?: string[] };
