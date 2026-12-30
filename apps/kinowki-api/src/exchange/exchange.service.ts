import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type { CollectorDto, ExchangeCollectorDto, ExchangeQueryDto, ExchangeSort } from '@kinowki/shared';

import { Flyer } from '../flyer/flyer.schema';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { matchCounts, type MatchCounts } from '../user-offer/offer-pipeline';
import { collectorActivity, collectorTotals } from '../user/collector-stages';
import { User } from '../user/user.schema';

type Candidate = Pick<CollectorDto, '_id' | 'name' | 'city' | 'recentlyActive'>;
type Ranked = Candidate & Pick<ExchangeCollectorDto, 'incoming' | 'outgoing'>;

function normalize(text: string) {
  return text.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '');
}

function rank(sort: ExchangeSort, viewer?: string) {
  const names = new Intl.Collator('pl');
  return (a: Ranked & { haveTotal?: number }, b: Ranked & { haveTotal?: number }) => {
    const own = Number(b._id === viewer) - Number(a._id === viewer);
    if (own) return own;
    if (sort !== 'name') {
      if (sort === 'have' && a.haveTotal !== b.haveTotal) return (b.haveTotal ?? 0) - (a.haveTotal ?? 0);
      if ((sort === 'incoming' || sort === 'outgoing') && a[sort] !== b[sort]) return b[sort] - a[sort];
      // Reciprocal matches outrank one-way offers, even if the single direction has a higher count.
      const mutual = Math.min(b.incoming, b.outgoing) - Math.min(a.incoming, a.outgoing);
      if (mutual) return mutual;
      if (!a.incoming || !a.outgoing) {
        const oneWay = Math.max(b.incoming, b.outgoing) - Math.max(a.incoming, a.outgoing);
        if (oneWay) return oneWay;
      }
    }
    return names.compare(a.name, b.name) || a._id.localeCompare(b._id);
  };
}

@Injectable()
export class ExchangeService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>
  ) {}

  async getPage({ first, rows, activity, name, sort }: ExchangeQueryDto, viewer?: string) {
    const order = viewer ? (sort ?? 'score') : sort === 'have' ? 'have' : 'name';
    // Only the ranking keys are global. Defer email and status counts until after filtering and paging.
    const [candidates, matches] = await Promise.all([
      this.users
        .aggregate<Candidate>([
          { $match: { isActive: true } },
          ...collectorActivity,
          { $project: { _id: { $toString: '$_id' }, name: 1, recentlyActive: 1, ...(name && { city: 1 }) } },
        ])
        .exec(),
      this.matches(viewer),
    ]);
    const term = normalize(name?.trim() ?? '');
    const counts = { active: 0, archive: 0, all: 0 };
    const filtered: Ranked[] = [];
    for (const candidate of candidates) {
      if (term && !normalize(candidate.name + ' ' + (candidate.city ?? '')).includes(term)) continue;
      const group = candidate.recentlyActive ? 'active' : 'archive';
      counts.all++;
      counts[group]++;
      if (!activity || activity === group) filtered.push({ ...candidate, ...matches(candidate._id) });
    }
    const totalRecords = filtered.length;
    const compare = rank(order, viewer);
    const end = first + rows;
    const data =
      first >= totalRecords
        ? []
        : order === 'have'
          ? (await this.withTotals(filtered)).sort(compare).slice(first, end)
          : await this.withTotals(filtered.sort(compare).slice(first, end));
    return { data, totalRecords, counts };
  }

  async get(id: string, viewer?: string): Promise<ExchangeCollectorDto> {
    const selected = new Types.ObjectId(id);
    const [catalogueSize, matches] = await Promise.all([
      viewer ? this.flyers.countDocuments().hint({ _id: 1 }).exec() : undefined,
      this.matches(viewer, selected),
    ]);
    const [row] = await this.users
      .aggregate<CollectorDto>([
        { $match: { _id: selected, isActive: true } },
        ...collectorActivity,
        ...collectorTotals(catalogueSize),
      ])
      .exec();
    if (!row) throw new NotFoundException('User not found');
    return { ...row, ...matches(row._id) };
  }

  private async withTotals(candidates: Ranked[]): Promise<ExchangeCollectorDto[]> {
    const ids = candidates.map(({ _id }) => new Types.ObjectId(_id));
    const totals = await this.users
      .aggregate<Omit<CollectorDto, 'recentlyActive'>>([
        { $match: { _id: { $in: ids }, isActive: true } },
        ...collectorTotals(),
      ])
      .exec();
    const byId = new Map(totals.map((row) => [row._id, row]));
    return candidates.flatMap((candidate) => {
      const row = byId.get(candidate._id);
      return row ? [{ ...candidate, ...row }] : [];
    });
  }

  private async matches(viewer?: string, selected?: Types.ObjectId) {
    if (!viewer || selected?.equals(viewer)) return () => ({ incoming: 0, outgoing: 0 });
    const [result] = await this.statuses
      .aggregate<MatchCounts>(matchCounts(new Types.ObjectId(viewer), selected))
      .exec();
    const incoming = new Map(result.want.map((row) => [String(row._id), row.count]));
    const outgoing = new Map(result.trade.map((row) => [String(row._id), row.count]));
    return (id: string) => ({ incoming: incoming.get(id) ?? 0, outgoing: outgoing.get(id) ?? 0 });
  }
}
