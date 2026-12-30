import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type { FilmWithReleasesDto, SmallFlyerDto, ReleaseDto, ReleaseWithFlyersDto } from '@kinowki/shared';

import type { ListedFilm } from '../film/film-dto';
import { catalogFields } from '../flyer/catalog-fields';
import { Flyer } from '../flyer/flyer.schema';
import { FlyerSizeDirectory } from '../flyer-size/flyer-size-directory';
import { Release } from '../release/release.schema';
import { flyerStatuses } from '../user-flyer/flyer-statuses';
import { sortFlyers } from '../utils';
import { withStringId } from '../utils/string-id';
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

@Injectable()
export class CatalogService {
  constructor(
    private readonly sizes: FlyerSizeDirectory,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>
  ) {}

  async releasesForFilms(ids: string[], onlyWithFlyers = false): Promise<ReleaseDto<string>[]> {
    const rows = await this.releases
      .aggregate<ReleaseRow>([
        {
          $match: {
            film: { $in: ids.map((id) => new Types.ObjectId(id)) },
            ...(onlyWithFlyers && { flyerCount: { $gt: 0 } }),
          },
        },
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
            'distributorDocs.logo': 1,
            'distributorDocs.flyerProbability': 1,
            'distributorDocs.pastReleasesCount': 1,
          },
        },
      ])
      .exec();

    return rows.map(({ _id, film, distributors, distributorDocs, ...release }) => ({
      ...release,
      revision: release.revision ?? 0,
      _id: _id.toString(),
      film: film.toString(),
      distributors: inReferenceOrder(distributors, distributorDocs),
    }));
  }

  async withReleases<T extends SmallFlyerDto>(
    films: ListedFilm[],
    userId: string | undefined,
    project: (row: FlyerRow) => T,
    onlyWithFlyers = false
  ): Promise<FilmWithReleasesDto<T>[]> {
    if (!films.length) return [];
    const releases = await this.releasesForFilms(
      films.map((film) => film._id),
      onlyWithFlyers
    );
    const byFilm = new Map<string, ReleaseWithFlyersDto<string, T>[]>();
    for (const release of await this.withFlyers(releases, userId, project)) {
      const group = byFilm.get(release.film) ?? [];
      group.push(release);
      byFilm.set(release.film, group);
    }
    return films.map((film) => ({ ...film, releases: byFilm.get(film._id) ?? [] }));
  }

  async withFlyers<TFilm, T extends SmallFlyerDto>(
    releases: ReleaseDto<TFilm>[],
    userId: string | undefined,
    project: (row: FlyerRow) => T
  ): Promise<ReleaseWithFlyersDto<TFilm, T>[]> {
    if (!releases.length) return [];
    const byRelease = new Map<string, T[]>();
    for (const release of releases) byRelease.set(release._id, []);

    const rows = await this.flyersForReleases([...byRelease.keys()], userId);
    for (const row of rows) {
      const flyer = project(row);
      for (const id of new Set(row.releases.map(String))) byRelease.get(id)?.push(flyer);
    }
    return releases.map((release) => ({
      ...release,
      revision: release.revision ?? 0,
      flyers: byRelease.get(release._id) ?? [],
    }));
  }

  async flyersForReleases(ids: string[], userId?: string) {
    const rows = await this.flyers
      .aggregate<FlyerRow>([
        { $match: { releases: { $in: ids.map((id) => new Types.ObjectId(id)) } } },
        { $sort: { createdAt: -1 } },
        { $project: catalogFields },
        ...flyerStatuses(userId),
      ])
      .exec();

    // Enrich each flyer once, even when it belongs to multiple releases on the page.
    const ranks = await this.sizes.ranksFor(rows);
    return rows.sort(sortFlyers(ranks));
  }
}
