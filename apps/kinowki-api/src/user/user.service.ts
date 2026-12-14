import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { FilterQuery, Model } from 'mongoose';

import type { CreateUserDto, UpdateUserDto, UserDto } from '@kinowki/shared';
import { CrudService } from '../utils';
import { User, type UserDocument } from './user.schema';

const publicFields = 'name email city haveTotal tradeTotal wantTotal';

export function toUserDto(user: UserDocument | UserDto): UserDto {
  return {
    _id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive ?? false,
    city: user.city,
    haveTotal: user.haveTotal,
    tradeTotal: user.tradeTotal,
    wantTotal: user.wantTotal,
  };
}

@Injectable()
export class UserService extends CrudService<User, UserDto, CreateUserDto, UpdateUserDto> {
  name = 'user';
  sortKey = 'name';

  constructor(@InjectModel(User.name) model: Model<User>) {
    super(model);
  }

  override async create(createDto: CreateUserDto) {
    return toUserDto(await this.model.create(createDto));
  }

  override async getAll(params?: { first: number; rows: number }, filters?: FilterQuery<User>): Promise<UserDto[]> {
    let query = this.model.find(filters ?? {});

    if (params) {
      query = query.limit(params.rows).skip(params.first);
    }

    const itemData = await query
      .sort({ [this.sortKey]: this.sortOrder })
      .collation({ locale: 'pl', strength: 1 })
      .select(publicFields)
      .lean<UserDto[]>()
      .exec();
    if (!itemData) {
      throw new NotFoundException(`User data not found!`);
    }
    return itemData;
  }

  async getPublicProfile(id: string) {
    const profile = await this.model.findOne({ _id: id, isActive: true }).select(publicFields).lean().exec();
    if (!profile) {
      throw new NotFoundException('User not found');
    }
    return profile;
  }

  findForLogin(email: string) {
    return this.model.findOne({ email }).select('+password').exec();
  }

  findByEmail(email: string) {
    return this.model.findOne({ email }).exec();
  }

  findByResetPasswordToken(token: string) {
    return this.model
      .findOne({
        resetPasswordToken: token,
        resetPasswordExpires: { $gt: new Date() },
      })
      .select('+resetPasswordToken +resetPasswordExpires')
      .exec();
  }
}
