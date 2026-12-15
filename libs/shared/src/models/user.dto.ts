export interface CreateUserDto {
  email: string;
  name: string;
  password: string;
  role: string;
  isActive: boolean;
  city?: string | null;
}

export interface UpdateUserDto extends Partial<CreateUserDto> {
  _id?: string;
}

export interface UserDto extends Omit<CreateUserDto, 'password'> {
  _id: string;
}

export type UserNameDto = Pick<UserDto, '_id' | 'name'>;
export type PublicUserDto = Pick<UserDto, '_id' | 'name' | 'email' | 'city'>;

export interface CollectorDto extends PublicUserDto {
  haveTotal: number;
  tradeTotal: number;
  wantTotal: number;
}

export type UserSettingsDto = Pick<UserDto, 'name' | 'email' | 'city'>;
export type UpdateProfileDto = Partial<Pick<UserSettingsDto, 'name' | 'city'>>;
