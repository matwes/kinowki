import type { ActivityCounts, PageResponseDto } from './page.dto';
import type { ActivityQueryDto } from './query.dto';
import type { CollectorDto } from './user.dto';

export const exchangeSorts = ['score', 'have', 'incoming', 'outgoing', 'name'] as const;
export type ExchangeSort = (typeof exchangeSorts)[number];

export interface ExchangeQueryDto extends ActivityQueryDto {
  sort?: ExchangeSort;
}

export interface ExchangeCollectorDto extends CollectorDto {
  incoming: number;
  outgoing: number;
}

export interface ExchangePageDto extends PageResponseDto<ExchangeCollectorDto> {
  counts: ActivityCounts;
}
