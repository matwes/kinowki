export enum UserFlyerStatus {
  HAVE = 0,
  TRADE = 1,
  WANT = 2,
  UNWANTED = 3,
}

export enum UserFlyerFilter {
  HAVE = 'have',
  TRADE = 'trade',
  TRADE_MATCH = 'trade-match',
  WANT = 'want',
  WANT_MATCH = 'want-match',
  UNWANTED = 'unwanted',
  UNMARKED = 'unmarked',
}

export interface CreateUserFlyerDto {
  flyer: string;
  status: UserFlyerStatus;
  /** Only a trade explicitly excluded from the collection stores false. */
  inCollection?: boolean;
  note?: string | null;
}

export type UpdateUserFlyerDto = Partial<Pick<CreateUserFlyerDto, 'status' | 'inCollection' | 'note'>>;

export interface UserFlyerDto extends CreateUserFlyerDto {
  flyerName: string;
  _id: string;
  user: string;
}

export interface PublicFlyerStatusesDto {
  have: string[];
  trade: string[];
  tradeOnlyCount?: number;
  want: string[];
}

export type ViewerFlyerStatusDto = Pick<UserFlyerDto, '_id' | 'user' | 'status' | 'inCollection' | 'note'>;

export interface FlyerStatusesDto extends PublicFlyerStatusesDto {
  userFlyer?: ViewerFlyerStatusDto;
}

export interface SavedFlyerStatusDto {
  data: UserFlyerDto;
  statuses: PublicFlyerStatusesDto;
}
