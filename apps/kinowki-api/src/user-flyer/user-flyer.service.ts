import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';

import {
  type CreateUserFlyerDto,
  type ExchangeFlyerDto,
  type PageDto,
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
import { publicStatuses, statusSummary } from './flyer-statuses';
import { UserFlyer } from './user-flyer.schema';

// Compare with the stored status in the write itself, including retries of a create.
// Text values in an aggregation update must stay literal even when they start with "$".
function statusUpdate({ status, note, inCollection }: UpdateUserFlyerDto, name?: string) {
  return [
    {
      $set: {
        ...(status !== undefined && {
          status,
          activityAt: { $cond: [{ $eq: ['$status', status] }, '$activityAt', '$$NOW'] },
        }),
        // Omitted on legacy records and checked trades. Note-only updates preserve the choice.
        ...((inCollection !== undefined || (status !== undefined && status !== UserFlyerStatus.TRADE)) && {
          inCollection:
            inCollection === false
              ? { $cond: [{ $eq: [status ?? '$status', UserFlyerStatus.TRADE] }, false, '$$REMOVE'] }
              : '$$REMOVE',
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

  private async unmarkedFilter(user: string | Types.ObjectId) {
    const marked = await this.model.distinct('flyer', { user }).exec();
    return { _id: { $nin: marked } };
  }

  async markUnmarked(user: string) {
    return this.users.withActiveAccount(user, async () => {
      const missing = await this.flyers
        .find(await this.unmarkedFilter(user), { sortName: 1, sortDate: 1 })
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

  async updateOwned(id: string, userId: string, input: UpdateUserFlyerDto) {
    if (input.status === undefined && input.note === undefined && input.inCollection === undefined) {
      throw new BadRequestException('Provide a status, collection choice or note');
    }

    const updated = await this.model
      .findOneAndUpdate({ _id: id, user: userId }, statusUpdate(input), { new: true })
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException('User flyer not found');
    }
    return toUserFlyer(updated);
  }

  async getPage(
    { state, user: userId, first, rows }: UserFlyerQueryDto,
    activeUser?: string
  ): Promise<PageDto<ExchangeFlyerDto>> {
    const user = new Types.ObjectId(userId);
    if (state === UserFlyerFilter.UNMARKED || state === UserFlyerFilter.UNWANTED) {
      if (!activeUser) throw new UnauthorizedException('Not logged in');
      // A missing collector must not look like a completely unmarked catalogue.
      await this.users.getPublicProfile(userId);
    }
    let source: PipelineStage[];
    if (state === UserFlyerFilter.TRADE_MATCH || state === UserFlyerFilter.WANT_MATCH) {
      if (!activeUser || user.equals(activeUser)) return { data: [], totalRecords: 0 };
      source = matchedStatuses(state, new Types.ObjectId(activeUser), user);
    } else if (state === UserFlyerFilter.UNMARKED) {
      // Match the stored flyerName order. Only hydrate the requested page.
      source = [
        { $match: await this.unmarkedFilter(user) },
        { $project: { flyer: '$_id', flyerName: { $concat: ['$sortDate', ' ', '$sortName'] } } },
      ];
    } else {
      const statuses = {
        [UserFlyerFilter.HAVE]: { $in: [UserFlyerStatus.HAVE, UserFlyerStatus.TRADE] },
        [UserFlyerFilter.TRADE]: UserFlyerStatus.TRADE,
        [UserFlyerFilter.WANT]: UserFlyerStatus.WANT,
        [UserFlyerFilter.UNWANTED]: UserFlyerStatus.UNWANTED,
      };
      const collectionFilter = state === UserFlyerFilter.HAVE ? { inCollection: { $ne: false } } : {};
      source = [
        { $match: { user, status: statuses[state], ...collectionFilter } },
        { $project: { flyer: 1, flyerName: 1 } },
      ];
    }
    const collection = state === UserFlyerFilter.UNMARKED ? this.flyers : this.model;
    const [page] = await collection
      .aggregate<PageDto<ExchangeFlyerRow>>([...source, ...flyerPage(first, rows, activeUser)])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return { data: page.data.map(toExchangeFlyer), totalRecords: page.totalRecords };
  }

  private async afterSave(data: UserFlyerDto): Promise<SavedFlyerStatusDto> {
    const [summary] = await this.model
      .aggregate<PublicStatusesRow>([
        { $match: { flyer: new Types.ObjectId(data.flyer) } },
        { $group: { _id: null, statuses: { $push: statusSummary } } },
        { $project: { _id: 0, ...publicStatuses } },
      ])
      .exec();
    return { data, statuses: summary ? toPublicStatuses(summary) : { have: [], trade: [], want: [] } };
  }
}
