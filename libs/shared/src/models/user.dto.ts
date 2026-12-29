export const userRoles = ['user', 'admin'] as const;
export type UserRole = (typeof userRoles)[number];

export interface CreateUserDto {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  isActive: boolean;
  city?: string | null;
}

export type UpdateUserDto = Partial<CreateUserDto>;

export interface UserDto extends Omit<CreateUserDto, 'password'> {
  _id: string;
  colorFlyerTiles: boolean;
}

export type UserNameDto = Pick<UserDto, '_id' | 'name'>;
export type PublicUserDto = Pick<UserDto, '_id' | 'name' | 'email' | 'city'>;

export interface CollectorDto extends PublicUserDto {
  recentlyActive: boolean;
  haveTotal: number;
  tradeTotal: number;
  wantTotal: number;
  otherTotals?: { unmarked: number; unwanted: number };
}

export type UserSettingsDto = Pick<UserDto, 'name' | 'email' | 'city' | 'colorFlyerTiles'>;
export type UpdateProfileDto = Partial<Omit<UserSettingsDto, 'email'>>;
