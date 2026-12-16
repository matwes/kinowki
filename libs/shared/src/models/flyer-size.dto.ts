export interface CreateFlyerSizeDto {
  width: number;
  height: number;
  name?: string | null;
}

export interface UpdateFlyerSizeDto extends CreateFlyerSizeDto {
  revision: number;
}

export interface FlyerSizeDto extends UpdateFlyerSizeDto {
  _id: string;
  isDefault: boolean;
  name?: string;
}

export interface AdminFlyerSizeDto extends FlyerSizeDto {
  count: number;
}

export type FlyerSizeFilter = string;
