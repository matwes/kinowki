import { BadRequestException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import type { FilterQuery, Model, Types } from 'mongoose';

import type { CreateUserDto, UpdateUserDto, UserDto } from '@kinowki/shared';

import { hashResetToken } from './reset-token';
import { CrudService } from '../utils';
import { User, type UserDocument } from './user.schema';

const publicFields = 'name email city haveTotal tradeTotal wantTotal';

function hashPassword(password: string) {
  if (typeof password !== 'string' || password.length < 8 || !/\d/.test(password)) {
    throw new BadRequestException('Password must contain at least 8 characters and a digit');
  }
  return bcrypt.hash(password, 10);
}

export function toUserDto(user: UserDocument): UserDto {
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
export class UserService extends CrudService<User, UserDto, CreateUserDto, UpdateUserDto> implements OnModuleInit {
  name = 'user';
  sortKey = 'name';

  constructor(@InjectModel(User.name) model: Model<User>) {
    super(model);
  }

  async onModuleInit() {
    // Migrate old links without overwriting a concurrent reset or token replacement.
    const legacy = this.model
      .find({ resetPasswordToken: /^[a-f0-9]{64}$/ })
      .select('_id +resetPasswordToken')
      .lean()
      .cursor();
    for await (const { _id, resetPasswordToken } of legacy) {
      await this.model.updateOne(
        { _id, resetPasswordToken },
        { $set: { resetPasswordToken: hashResetToken(resetPasswordToken) } },
        { runValidators: true }
      );
    }
  }

  override async create(createDto: CreateUserDto) {
    const password = await hashPassword(createDto.password);
    return toUserDto(await this.model.create({ ...createDto, password }));
  }

  override async update(id: string | Types.ObjectId, dto: UpdateUserDto) {
    const { name, email, city, role, isActive, haveTotal, tradeTotal, wantTotal } = dto;
    const password = dto.password === undefined ? undefined : await hashPassword(dto.password);
    const updated = await this.model
      .findByIdAndUpdate(
        id,
        {
          $set: { name, email, city, role, isActive, haveTotal, tradeTotal, wantTotal, password },
          ...(password || isActive === false ? { $inc: { sessionVersion: 1 } } : {}),
          ...(password ? { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } } : {}),
        },
        { new: true, runValidators: true }
      )
      .exec();
    if (!updated) throw new NotFoundException('User not found');
    return toUserDto(updated);
  }

  override async getAll(params?: { first: number; rows: number }, filters?: FilterQuery<User>): Promise<UserDto[]> {
    let query = this.model.find(filters ?? {});

    if (params) {
      query = query.limit(params.rows).skip(params.first);
    }

    const itemData = await query
      .sort({ [this.sortKey]: this.sortOrder, _id: 1 })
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
    return this.model.findOne({ email }).select('+password +sessionVersion').exec();
  }

  findByEmail(email: string) {
    return this.model.findOne({ email }).exec();
  }

  findForSession(userId: Types.ObjectId) {
    return this.model.findOne({ _id: userId, isActive: true }).select('+sessionVersion').exec();
  }

  async resetPassword(token: string, newPassword: string) {
    const resetPasswordToken = hashResetToken(token);
    if (!(await this.model.exists({ resetPasswordToken, resetPasswordExpires: { $gt: new Date() } }))) return null;
    const password = await hashPassword(newPassword);
    // Consume the token and invalidate all earlier sessions in the same write.
    return this.model
      .findOneAndUpdate(
        { resetPasswordToken, resetPasswordExpires: { $gt: new Date() } },
        {
          $set: { password },
          $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
          $inc: { sessionVersion: 1 },
        },
        { new: true, runValidators: true }
      )
      .select('_id sessionVersion')
      .exec();
  }
}
