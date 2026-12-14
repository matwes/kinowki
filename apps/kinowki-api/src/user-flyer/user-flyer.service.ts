import { BadRequestException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type PipelineStage, Types } from 'mongoose';

import {
  type CreateUserFlyerDto,
  type ExchangeFlyerDto,
  type FlyerDto,
  type PageDto,
  type PageParams,
  type PublicFlyerStatusesDto,
  type SavedFlyerStatusDto,
  type UpdateUserFlyerDto,
  type UserFlyerDto,
  UserFlyerFilter,
  UserFlyerStatus,
} from '@kinowki/shared';

import { CrudService } from '../utils';
import { UserFlyer } from './user-flyer.schema';
import { UserService } from '../user/user.service';
import { matchedStatuses } from '../user-offer/offer-pipeline';
import { publicStatuses } from './flyer-statuses';
import { flyerPage } from './flyer-page';

type Totals = { haveTotal: number; tradeTotal: number; wantTotal: number };
const emptyTotals: Totals = { haveTotal: 0, tradeTotal: 0, wantTotal: 0 };

@Injectable()
export class UserFlyerService
  extends CrudService<UserFlyer, UserFlyerDto, CreateUserFlyerDto, UpdateUserFlyerDto>
  implements OnModuleInit
{
  name = 'user flyer';
  sortKey = 'flyer';

  constructor(@InjectModel(UserFlyer.name) model: Model<UserFlyer>, private readonly userService: UserService) {
    super(model);
  }

  override async create(createDto: CreateUserFlyerDto) {
    return (
      await this.model.findOneAndUpdate(
        {
          user: createDto.user,
          flyer: createDto.flyer,
        },
        { $set: createDto },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
          runValidators: true,
        }
      )
    ).toObject<UserFlyerDto>();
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

  async insertMany(toInsert: CreateUserFlyerDto[]) {
    return await this.model.insertMany(toInsert, { ordered: false });
  }

  updateFlyerName(flyer: string | Types.ObjectId, flyerName: string) {
    return this.model.updateMany({ flyer }, { $set: { flyerName } }, { runValidators: true });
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

  async afterSave(data: UserFlyerDto, refreshStats: boolean): Promise<SavedFlyerStatusDto> {
    const [statuses] = await Promise.all([
      this.statusesForFlyer(data.flyer),
      refreshStats ? this.refreshUserStats(data.user.toString()) : undefined,
    ]);
    return { data, statuses };
  }

  private async statusesForFlyer(flyer: string): Promise<PublicFlyerStatusesDto> {
    const [summary] = await this.model
      .aggregate<PublicFlyerStatusesDto>([
        { $match: { flyer: new Types.ObjectId(flyer) } },
        { $group: { _id: null, statuses: { $push: { user: '$user', status: '$status' } } } },
        { $project: { _id: 0, ...publicStatuses } },
      ])
      .exec();
    return summary ?? { have: [], trade: [], want: [] };
  }

  onModuleInit() {
    return this.syncCollectionTotals();
  }

  async removeForFlyer(flyer: string) {
    const owners = await this.model.distinct('user', { flyer }).exec();
    const result = await this.deleteMany({ flyer });
    if (owners.length) await this.syncCollectionTotals(owners);
    return result;
  }

  private async syncCollectionTotals(ids?: Types.ObjectId[]) {
    const [users, totals] = await Promise.all([
      this.userService.getAll(undefined, ids ? { _id: { $in: ids } } : undefined),
      this.collectionTotals(ids),
    ]);
    const byUser = new Map(totals.map(({ _id, ...counts }) => [_id.toString(), counts]));
    for (const user of users) {
      const current = byUser.get(user._id.toString()) ?? emptyTotals;
      if (
        current.haveTotal !== user.haveTotal ||
        current.tradeTotal !== user.tradeTotal ||
        current.wantTotal !== user.wantTotal
      ) {
        await this.userService.update(user._id, current);
      }
    }
  }

  async refreshUserStats(userId: string) {
    const [row] = await this.collectionTotals([new Types.ObjectId(userId)]);
    const { haveTotal, tradeTotal, wantTotal } = row ?? emptyTotals;
    await this.userService.update(userId, { haveTotal, tradeTotal, wantTotal });
  }

  private collectionTotals(ids?: Types.ObjectId[]) {
    const { HAVE, TRADE, WANT } = UserFlyerStatus;
    return this.model
      .aggregate<Totals & { _id: Types.ObjectId }>([
        { $match: { ...(ids ? { user: { $in: ids } } : {}), status: { $in: [HAVE, TRADE, WANT] } } },
        {
          $group: {
            _id: '$user',
            haveTotal: { $sum: { $cond: [{ $in: ['$status', [HAVE, TRADE]] }, 1, 0] } },
            tradeTotal: { $sum: { $cond: [{ $eq: ['$status', TRADE] }, 1, 0] } },
            wantTotal: { $sum: { $cond: [{ $eq: ['$status', WANT] }, 1, 0] } },
          },
        },
      ])
      .exec();
  }

  async migrateUserFlyersFlyerName() {
    console.log('Starting migration: setting flyerName for UserFlyers...');

    const userFlyers = await this.model
      .find({}, { flyer: 1 })
      .populate<{ flyer: Pick<FlyerDto, 'sortDate' | 'sortName'> | null }>({
        path: 'flyer',
        select: { sortDate: 1, sortName: 1 },
      })
      .lean();
    console.log(`Found ${userFlyers.length} UserFlyers to update.`);

    let updated = 0;
    for (const { _id, flyer: item } of userFlyers) {
      if (!item?.sortDate || !item.sortName) continue;
      const flyerName = item.sortDate + ' ' + item.sortName;
      const result = await this.model.updateOne({ _id }, { $set: { flyerName } }, { runValidators: true });
      updated += result.modifiedCount;
    }
    console.log('Migration finished. Updated records', updated);
  }
}
