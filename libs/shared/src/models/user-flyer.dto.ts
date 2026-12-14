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
}

export interface CreateUserFlyerDto {
  user?: string;
  flyer: string;
  status: UserFlyerStatus;
  note?: string;
}

export type UpdateUserFlyerDto = Partial<Pick<CreateUserFlyerDto, 'status' | 'note'>>;

export interface UserFlyerDto extends CreateUserFlyerDto {
  flyerName: string;
  _id: string;
  user: string;
}

export interface PublicFlyerStatusesDto {
  have: string[];
  trade: string[];
  want: string[];
}

export interface FlyerStatusesDto extends PublicFlyerStatusesDto {
  userFlyer?: UserFlyerDto;
}

export interface SavedFlyerStatusDto {
  data: UserFlyerDto;
  statuses: PublicFlyerStatusesDto;
}
