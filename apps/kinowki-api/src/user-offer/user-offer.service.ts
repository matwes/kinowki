import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type { UserOfferDto } from '@kinowki/shared';

import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { offerCounts } from './offer-pipeline';

type Count = { _id: Types.ObjectId; count: number };
type Counts = { trade: Count[]; want: Count[]; others: { _id: Types.ObjectId }[] };

@Injectable()
export class UserOfferService {
  constructor(@InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>) {}

  async getOffers(activeUser: string): Promise<UserOfferDto> {
    const [result] = await this.statuses.aggregate<Counts>(offerCounts(new Types.ObjectId(activeUser))).exec();

    const counts = (matches: Count[]) => {
      const byUser = new Map(matches.map(({ _id, count }) => [_id.toString(), count]));
      return Object.fromEntries(result.others.map(({ _id }) => [_id.toString(), byUser.get(_id.toString()) ?? 0]));
    };
    return { activeUser, offers: { trade: counts(result.trade), want: counts(result.want) } };
  }
}
