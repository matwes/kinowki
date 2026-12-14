import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';
import type { z } from 'zod';

import {
  type PageParams,
  type CreateUserFlyerDto,
  type PageDto,
  type ExchangeFlyerDto,
  type PublicFlyerStatusesDto,
  type SavedFlyerStatusDto,
  type UpdateUserFlyerDto,
  type UserFlyerDto,
  UserFlyerFilter,
  UserFlyerStatus,
} from '@kinowki/shared';

import { flyerName } from '../catalog-write/flyer-metadata';
import { Flyer } from '../flyer/flyer.schema';
import { matchedStatuses } from '../user-offer/offer-pipeline';
import { UserService } from '../user/user.service';
import type { userFlyerQuery } from '../validation/schemas';
import { flyerPage } from './flyer-page';
import { publicStatuses } from './flyer-statuses';
import { UserFlyer } from './user-flyer.schema';

@Injectable()
export class UserFlyerService {
  constructor(
    @InjectModel(UserFlyer.name) private readonly model: Model<UserFlyer>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    private readonly users: UserService
  ) {}

  getPage({ user, state, ...page }: z.infer<typeof userFlyerQuery>, viewer?: string) {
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
      return this.model
        .findOneAndUpdate(
          { user: input.user, flyer: flyer._id },
          { $set: { ...input, flyerName: flyerName(flyer) } },
          { upsert: true, new: true, runValidators: true }
        )
        .lean<UserFlyerDto>()
        .orFail()
        .exec();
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
      const result = await this.model.bulkWrite(
        missing.map((flyer) => ({
          updateOne: {
            filter: { user, flyer: flyer._id },
            update: {
              $setOnInsert: { user, flyer: flyer._id, flyerName: flyerName(flyer), status: UserFlyerStatus.WANT },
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
      .findOneAndUpdate({ _id: id, user: userId }, { $set: { status, note } }, { new: true, runValidators: true })
      .lean<UserFlyerDto>()
      .exec();
    if (!updated) {
      throw new NotFoundException('User flyer not found');
    }
    return updated;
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
      .aggregate<PageDto<ExchangeFlyerDto>>([...source, ...flyerPage(first, rows, activeUser)])
      .collation({ locale: 'pl', strength: 1 })
      .exec();
    return page;
  }

  private async afterSave(data: UserFlyerDto): Promise<SavedFlyerStatusDto> {
    const [summary] = await this.model
      .aggregate<PublicFlyerStatusesDto>([
        { $match: { flyer: new Types.ObjectId(data.flyer) } },
        { $group: { _id: null, statuses: { $push: { user: '$user', status: '$status' } } } },
        { $project: { _id: 0, ...publicStatuses } },
      ])
      .exec();
    return { data, statuses: summary ?? { have: [], trade: [], want: [] } };
  }
}
