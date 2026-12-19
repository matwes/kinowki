import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';

import {
  type CreateUserFlyerDto,
  type ExchangeFlyerDto,
  type PageDto,
  type PageParams,
  type SavedFlyerStatusDto,
  type UpdateUserFlyerDto,
  type UserFlyerDto,
  type UserFlyerQueryDto,
  UserFlyerFilter,
  UserFlyerStatus,
} from '@kinowki/shared';

import { toExchangeFlyer, toPublicStatuses, toUserFlyer } from '../catalog-read/catalog-dto';
import type { ExchangeFlyerRow, PublicStatusesRow } from '../catalog-read/catalog.types';
import { flyerName } from '../catalog-write/flyer-metadata';
import { Flyer } from '../flyer/flyer.schema';
import { matchedStatuses } from '../user-offer/offer-pipeline';
import { UserService } from '../user/user.service';
import { flyerPage } from './flyer-page';
import { publicStatuses } from './flyer-statuses';
import { UserFlyer } from './user-flyer.schema';

// Compare with the stored status in the write itself, including retries of a create.
// Text values in an aggregation update must stay literal even when they start with "$".
function statusUpdate({ status, note }: UpdateUserFlyerDto, name?: string) {
  return [
    {
      $set: {
        ...(status !== undefined && {
          status,
          activityAt: { $cond: [{ $eq: ['$status', status] }, '$activityAt', '$$NOW'] },
        }),
        ...(note !== undefined && { note: { $literal: note } }),
        ...(name !== undefined && { flyerName: { $literal: name } }),
      },
    },
  ];
}

@Injectable()
export class UserFlyerService {
  constructor(
    @InjectModel(UserFlyer.name) private readonly model: Model<UserFlyer>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly users: UserService
  ) {}

  getPage({ user, state, ...page }: UserFlyerQueryDto, viewer?: string) {
    return this.getAllWithReleases(state, user, viewer, page);
  }

  async countUnmarked(user: string) {
    const [total, marked] = await Promise.all([
      this.flyers.countDocuments().exec(),
      this.model.countDocuments({ user }).exec(),
    ]);
    return total - marked;
  }

  async saveNew(user: string, input: CreateUserFlyerDto) {
    return this.afterSave(await this.create({ ...input, user }));
  }

  async saveOwned(id: string, user: string, input: UpdateUserFlyerDto) {
    return this.afterSave(await this.updateOwned(id, user, input));
  }

  create(input: CreateUserFlyerDto & { user: string }) {
    return this.users.withActiveAccount(input.user, async () => {
      const flyer = await this.flyers.findById(input.flyer, { sortName: 1, sortDate: 1 }).lean().exec();
      if (!flyer) throw new NotFoundException('Nie znaleziono ulotki.');
      const row = await this.model
        .findOneAndUpdate({ user: input.user, flyer: flyer._id }, statusUpdate(input, flyerName(flyer)), {
          upsert: true,
          new: true,
        })
        .lean()
        .orFail()
        .exec();
      return toUserFlyer(row);
    });
  }

  async markUnmarked(user: string) {
    return this.users.withActiveAccount(user, async () => {
      const existing = await this.model.distinct('flyer', { user }).exec();
      const missing = await this.flyers
        .find({ _id: { $nin: existing } }, { sortName: 1, sortDate: 1 })
        .lean()
        .exec();
      if (!missing.length) return 0;
      const activityAt = new Date();
      const result = await this.model.bulkWrite(
        missing.map((flyer) => ({
          updateOne: {
            filter: { user, flyer: flyer._id },
            update: {
              $setOnInsert: {
                user,
                flyer: flyer._id,
                flyerName: flyerName(flyer),
                status: UserFlyerStatus.WANT,
                activityAt,
              },
            },
            upsert: true,
          },
        }))
      );
      return result.upsertedCount;
    });
  }

  async updateOwned(id: string, userId: string, { status, note }: UpdateUserFlyerDto) {
    if (status === undefined && note === undefined) {
      throw new BadRequestException('Provide a status or note');
    }

    const updated = await this.model
      .findOneAndUpdate({ _id: id, user: userId }, statusUpdate({ status, note }), { new: true })
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException('User flyer not found');
    }
    return toUserFlyer(updated);
  }

  async getAllWithReleases(
    state: UserFlyerFilter,
    userId: string,
    activeUser: string | undefined,
    { first, rows }: PageParams
  ): Promise<PageDto<ExchangeFlyerDto>> {
    const user = new Types.ObjectId(userId);
    let source: PipelineStage[];
    if (state === UserFlyerFilter.TRADE_MATCH || state === UserFlyerFilter.WANT_MATCH) {
      if (!activeUser || user.equals(activeUser)) return { data: [], totalRecords: 0 };
      source = matchedStatuses(state, new Types.ObjectId(activeUser), user);
    } else {
      const statuses = {
        [UserFlyerFilter.HAVE]: { $in: [UserFlyerStatus.HAVE, UserFlyerStatus.TRADE] },
        [UserFlyerFilter.TRADE]: UserFlyerStatus.TRADE,
        [UserFlyerFilter.WANT]: UserFlyerStatus.WANT,
      };
      source = [{ $match: { user, status: statuses[state] } }, { $project: { flyer: 1, flyerName: 1 } }];
    }
    const [page] = await this.model
      .aggregate<PageDto<ExchangeFlyerRow>>([...source, ...flyerPage(first, rows, activeUser)])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return { data: page.data.map(toExchangeFlyer), totalRecords: page.totalRecords };
  }

  private async afterSave(data: UserFlyerDto): Promise<SavedFlyerStatusDto> {
    const [summary] = await this.model
      .aggregate<PublicStatusesRow>([
        { $match: { flyer: new Types.ObjectId(data.flyer) } },
        { $group: { _id: null, statuses: { $push: { user: '$user', status: '$status' } } } },
        { $project: { _id: 0, ...publicStatuses } },
      ])
      .exec();
    return { data, statuses: summary ? toPublicStatuses(summary) : { have: [], trade: [], want: [] } };
  }
}
