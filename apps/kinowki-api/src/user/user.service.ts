import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, type PipelineStage, Types } from 'mongoose';

import {
  UserFlyerStatus,
  type AuthRequests,
  type CollectorDto,
  type PageDto,
  type PageParams,
  type CreateUserDto,
  type UpdateProfileDto,
  type UpdateUserDto,
  type UserDto,
  type UserNameDto,
  type PublicUserDto,
} from '@kinowki/shared';

import { Session } from '../auth/session.schema';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Flyer } from '../flyer/flyer.schema';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { pageFacet } from '../utils/page-facet';
import { hashResetToken } from './reset-token';
import { User, type UserDocument } from './user.schema';

const publicFields = { name: 1, email: 1, city: 1 };
const stringId = { $toString: '$_id' };

type StatusGroup = 'have' | 'trade' | 'want' | 'unwanted';

// Separate equality counts use the existing { user, status, flyer } index.
function countStatus(status: UserFlyerStatus, as: StatusGroup): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'userflyers',
      localField: '_id',
      foreignField: 'user',
      pipeline: [
        { $match: { status } },
        status === UserFlyerStatus.TRADE
          ? {
              $group: {
                _id: null,
                total: { $sum: 1 },
                collected: { $sum: { $cond: [{ $eq: ['$inCollection', false] }, 0, 1] } },
              },
            }
          : { $count: 'total' },
      ],
      as,
    },
  };
}

function total(group: StatusGroup) {
  return { $ifNull: [{ $first: '$' + group + '.total' }, 0] };
}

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
    colorFlyerTiles: user.colorFlyerTiles,
  };
}

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name) private readonly model: Model<User>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly writes: CatalogWrites
  ) {}

  async create(createDto: CreateUserDto) {
    const password = await hashPassword(createDto.password);
    return toUserDto(await this.model.create({ ...createDto, password }));
  }

  async register({ name, email, password }: AuthRequests['register']) {
    const user = await this.model.create({
      name,
      email,
      password: await hashPassword(password),
      role: 'user',
      isActive: false,
      activationPending: true,
    });
    return toUserDto(user);
  }

  findPendingRegistration(email: string) {
    return this.model
      .findOne({ email, role: 'user', isActive: false, activationPending: true })
      .select('_id email')
      .lean()
      .exec();
  }

  async activateRegistration(id: string, email: string) {
    const result = await this.model.updateOne(
      {
        _id: id,
        email,
        role: 'user',
        isActive: false,
        $or: [
          { activationPending: true },
          // Honour still-valid links issued before activationPending existed, unless the account was revoked.
          { activationPending: { $exists: false }, sessionVersion: { $in: [null, 0] } },
        ],
      },
      { $set: { isActive: true, activationPending: false } }
    );
    return result.modifiedCount === 1;
  }

  async update(id: string | Types.ObjectId, dto: UpdateUserDto & UpdateProfileDto) {
    const { name, email, city, role, isActive, colorFlyerTiles } = dto;
    const password = dto.password === undefined ? undefined : await hashPassword(dto.password);
    const cancelActivation = isActive !== undefined || email !== undefined || role !== undefined;
    const updated = await this.model
      .findByIdAndUpdate(
        id,
        {
          $set: {
            name,
            email,
            city,
            role,
            isActive,
            colorFlyerTiles,
            password,
            ...(cancelActivation && { activationPending: false }),
          },
          ...(password || isActive === false ? { $inc: { sessionVersion: 1 } } : {}),
          ...(password ? { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } } : {}),
        },
        { new: true, runValidators: true }
      )
      .exec();
    if (!updated) throw new NotFoundException('User not found');
    return toUserDto(updated);
  }

  async delete(id: string | Types.ObjectId) {
    const user = new Types.ObjectId(id);
    const deleted = await this.writes.remove(this.model, user, async (session) => {
      await this.sessions.deleteMany({ user }, { session }).exec();
      await this.statuses.deleteMany({ user }, { session }).exec();
      // Retired offers are not read by the application, but may still link this account.
      const owner = { $in: [user, user.toString()] };
      await this.model.db
        .collection('useroffers')
        .deleteMany({ $or: [{ userTrade: owner }, { userWant: owner }] }, { session });
    });
    return toUserDto(deleted);
  }

  // Authentication may have finished before a queued account deletion.
  withActiveAccount<T>(id: string | Types.ObjectId, insert: () => Promise<T>) {
    return this.writes.withStableReferences(async () => {
      if (!(await this.model.exists({ _id: id, isActive: true }))) throw new UnauthorizedException();
      return insert();
    });
  }

  async getCollectors(params: PageParams, includeOther = false) {
    const collectedTrades = { $ifNull: [{ $first: '$trade.collected' }, 0] };
    const haveTotal = { $add: [total('have'), collectedTrades] };
    const marked = { $add: [total('have'), total('trade'), total('want'), total('unwanted')] };
    // Count the catalogue once per directory request, never once per collector.
    const totalFlyers = includeOther ? await this.flyers.countDocuments().hint({ _id: 1 }).exec() : 0;
    return this.activePage<CollectorDto>(params, [
      {
        $lookup: {
          from: 'userflyers',
          localField: '_id',
          foreignField: 'user',
          pipeline: [{ $sort: { activityAt: -1 } }, { $limit: 1 }, { $project: { _id: 0, activityAt: 1 } }],
          as: 'latest',
        },
      },
      countStatus(UserFlyerStatus.HAVE, 'have'),
      countStatus(UserFlyerStatus.TRADE, 'trade'),
      countStatus(UserFlyerStatus.WANT, 'want'),
      ...(includeOther ? [countStatus(UserFlyerStatus.UNWANTED, 'unwanted')] : []),
      {
        $project: {
          _id: stringId,
          ...publicFields,
          recentlyActive: {
            $gte: [
              { $first: '$latest.activityAt' },
              { $dateSubtract: { startDate: '$$NOW', unit: 'month', amount: 3, timezone: 'Europe/Warsaw' } },
            ],
          },
          haveTotal,
          tradeTotal: total('trade'),
          wantTotal: total('want'),
          ...(includeOther && {
            otherTotals: {
              unwanted: total('unwanted'),
              unmarked: { $max: [0, { $subtract: [totalFlyers, marked] }] },
            },
          }),
        },
      },
    ]);
  }

  getNames(params: PageParams) {
    return this.activePage<UserNameDto>(params, [{ $project: { _id: stringId, name: 1 } }]);
  }

  private async activePage<T>({ first, rows }: PageParams, fields: PipelineStage.FacetPipelineStage[]) {
    const [page] = await this.model
      .aggregate<PageDto<T>>([
        { $match: { isActive: true } },
        { $sort: { name: 1, _id: 1 } },
        ...pageFacet([{ $skip: first }, { $limit: rows }, ...fields]),
      ])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return page;
  }

  async getPublicProfile(id: string): Promise<PublicUserDto> {
    const profile = await this.model.findOne({ _id: id, isActive: true }).select(publicFields).lean().exec();
    if (!profile) throw new NotFoundException('User not found');
    return { _id: profile._id.toString(), name: profile.name, email: profile.email, city: profile.city };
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
