import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type {
  CatalogFilmDto,
  FilmWithReleasesDto,
  CatalogFlyerDto,
  ReleaseDto,
  ReleaseWithFlyersDto,
} from '@kinowki/shared';

import { catalogFields } from '../flyer/catalog-fields';
import { Flyer } from '../flyer/flyer.schema';
import { Release } from '../release/release.schema';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { sortFlyers } from '../utils';
import { withStringId } from '../utils/string-id';
import { displayFields } from './catalog-dto';
import type { FlyerRow, ReleaseRow } from './catalog.types';

// $lookup returns a set. Preserve the reference order and skip missing documents as populate did.
function inReferenceOrder<T extends { _id: Types.ObjectId }>(ids: Types.ObjectId[], docs: T[]) {
  const byId = new Map(
    docs.map((doc) => {
      const dto = withStringId(doc);
      return [dto._id, dto];
    })
  );
  return (ids ?? []).flatMap((id) => byId.get(String(id)) ?? []);
}

function catalogFlyer(row: FlyerRow): CatalogFlyerDto {
  return {
    ...displayFields(row),
    tags: inReferenceOrder(row.tags, row.tagDocs),
    releases: row.releases.map(String),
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
            revision: 1,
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
      revision: release.revision ?? 0,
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
        {
          $lookup: {
            from: 'tags',
            localField: 'tags',
            foreignField: '_id',
            pipeline: [{ $project: { name: 1 } }],
            as: 'tagDocs',
          },
        },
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
      revision: release.revision ?? 0,
      flyers: (byRelease.get(release._id.toString()) ?? []).sort(sortFlyers),
    }));
  }
}
