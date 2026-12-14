import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type {
  DistributorSummaryDto,
  CatalogFilmDto,
  FilmWithReleasesDto,
  CatalogFlyerDto,
  ReleaseDto,
  ReleaseWithFlyersDto,
  TagDto,
} from '@kinowki/shared';

import { catalogFields, type CatalogFlyer } from '../flyer/catalog-fields';
import { Flyer } from '../flyer/flyer.schema';
import type { UserFlyer } from '../user-flyer/user-flyer.schema';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { sortFlyers } from '../utils';
import { Release } from './release.schema';

type MongoDoc<T> = Omit<T, '_id'> & { _id: Types.ObjectId };
type ReleaseRow = MongoDoc<Release> & { distributorDocs: MongoDoc<DistributorSummaryDto>[] };
type FlyerRow = MongoDoc<CatalogFlyer> & {
  tagDocs: MongoDoc<TagDto>[];
  have: Types.ObjectId[];
  trade: Types.ObjectId[];
  want: Types.ObjectId[];
  userFlyer?: MongoDoc<UserFlyer>;
};

// $lookup returns a set. Preserve the reference order and skip missing documents as populate did.
function inReferenceOrder<T extends { _id: Types.ObjectId }>(ids: Types.ObjectId[], docs: T[]) {
  const byId = new Map(docs.map(({ _id, ...doc }) => [_id.toString(), { ...doc, _id: _id.toString() }]));
  return (ids ?? []).flatMap((id) => byId.get(String(id)) ?? []);
}

function catalogFlyer({
  _id,
  tags,
  tagDocs,
  releases,
  have,
  trade,
  want,
  userFlyer,
  ...flyer
}: FlyerRow): CatalogFlyerDto {
  return {
    ...flyer,
    _id: _id.toString(),
    tags: inReferenceOrder(tags, tagDocs),
    releases: releases.map(String),
    have: have.map(String),
    trade: trade.map(String),
    want: want.map(String),
    userFlyer: userFlyer && {
      ...userFlyer,
      _id: userFlyer._id.toString(),
      flyer: userFlyer.flyer.toString(),
      user: userFlyer.user.toString(),
    },
  };
}

@Injectable()
export class CatalogService {
  constructor(
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>
  ) {}

  async withReleases(films: CatalogFilmDto[], userId?: string): Promise<FilmWithReleasesDto[]> {
    if (!films.length) return [];
    const rows = await this.releases
      .aggregate<ReleaseRow>([
        { $match: { film: { $in: films.map((film) => new Types.ObjectId(film._id)) } } },
        { $sort: { date: 1 } },
        { $lookup: { from: 'distributors', localField: 'distributors', foreignField: '_id', as: 'distributorDocs' } },
        {
          $project: {
            film: 1,
            distributors: 1,
            date: 1,
            releaseType: 1,
            note: 1,
            'distributorDocs._id': 1,
            'distributorDocs.name': 1,
            'distributorDocs.flyerProbability': 1,
          },
        },
      ])
      .exec();

    const releases: ReleaseDto<string>[] = rows.map(({ _id, film, distributors, distributorDocs, ...release }) => ({
      ...release,
      _id: _id.toString(),
      film: film.toString(),
      distributors: inReferenceOrder(distributors, distributorDocs),
    }));
    const byFilm = new Map<string, ReleaseWithFlyersDto<string>[]>();
    for (const release of await this.withFlyers(releases, userId)) {
      const group = byFilm.get(release.film) ?? [];
      group.push(release);
      byFilm.set(release.film, group);
    }
    return films.map((film) => {
      const releases = byFilm.get(film._id.toString()) ?? [];
      return { ...film, releases, flyerCount: releases.reduce((count, release) => count + release.flyers.length, 0) };
    });
  }

  async withFlyers<TFilm>(releases: ReleaseDto<TFilm>[], userId?: string): Promise<ReleaseWithFlyersDto<TFilm>[]> {
    if (!releases.length) return [];
    const byRelease = new Map<string, CatalogFlyerDto[]>();
    for (const release of releases) byRelease.set(release._id.toString(), []);

    const rows = await this.flyers
      .aggregate<FlyerRow>([
        { $match: { releases: { $in: releases.map((release) => new Types.ObjectId(release._id)) } } },
        { $sort: { createdAt: -1 } },
        { $project: catalogFields },
        { $lookup: { from: 'tags', localField: 'tags', foreignField: '_id', as: 'tagDocs' } },
        ...flyerStatuses(userId),
      ])
      .exec();

    // Enrich each flyer once, even when it belongs to multiple releases on the page.
    for (const row of rows) {
      const flyer = catalogFlyer(row);
      for (const id of new Set(flyer.releases)) byRelease.get(id)?.push(flyer);
    }
    return releases.map((release) => ({
      ...release,
      flyers: (byRelease.get(release._id.toString()) ?? []).sort(sortFlyers),
    }));
  }
}
