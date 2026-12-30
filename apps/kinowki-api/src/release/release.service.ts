import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, type Model, Types, type PipelineStage } from 'mongoose';

import type {
  CreateReleaseDto,
  DistributorReleaseStatsDto,
  PageDto,
  PageParams,
  ReleaseOptionDto,
  ReleaseOptionsQueryDto,
  ReleaseQueryDto,
  UpdateReleaseDto,
} from '@kinowki/shared';

import { toGalleryFlyer, toRelease, toSmallFlyer } from '../catalog-read/catalog-dto';
import { CatalogService } from '../catalog-read/catalog.service';
import type { ReleaseDetailsRow, ReleaseOptionRow } from '../catalog-read/catalog.types';
import { findByIdOrFail } from '../catalog-read/find-by-id';
import { FilmEditorService } from '../catalog-write/film-editor.service';
import { filmSummaryFields, filmSummaryLookup } from '../film/film-dto';
import { Film } from '../film/film.schema';
import { pageFacet } from '../utils/page-facet';
import { getRegex } from '../utils/regex';
import { withStringId } from '../utils/string-id';
import { Release } from './release.schema';
import { toStoredRelease } from './stored-release';

interface DistributorFilter {
  id: Types.ObjectId;
  year?: number;
  withFlyers: boolean;
  omitStats: boolean;
}

// Apply list filters only to the data branch so year choices remain independent.
function distributorPage(id: Types.ObjectId, data: PipelineStage.FacetPipelineStage[]): PipelineStage[] {
  return [
    {
      $facet: {
        data,
        years: [
          {
            $group: {
              _id: { $toInt: { $substrBytes: ['$date', 0, 4] } },
              releases: { $sum: 1 },
              flyers: { $sum: '$flyerCount' },
              withFlyers: { $sum: { $cond: [{ $gt: ['$flyerCount', 0] }, 1, 0] } },
            },
          },
          { $sort: { _id: -1 } },
          { $project: { _id: 0, year: '$_id', releases: 1, flyers: 1, withFlyers: 1 } },
        ],
      },
    },
    // A direct link can point to an empty result or to a different directory page.
    {
      $lookup: {
        from: 'distributors',
        pipeline: [{ $match: { _id: id } }, { $project: { name: 1, logo: 1 } }],
        as: 'selected',
      },
    },
    { $project: { data: 1, stats: { years: '$years', distributor: { $first: '$selected' } } } },
  ];
}

@Injectable()
export class ReleaseService {
  constructor(
    private readonly catalog: CatalogService,
    @InjectModel(Release.name) private readonly model: Model<Release>,
    @InjectModel(Film.name) private readonly films: Model<Film>,
    private readonly editor: FilmEditorService
  ) {}

  async gallery(id: string, userId?: string) {
    const rows = await this.catalog.flyersForReleases([id], userId);
    return rows.map(toGalleryFlyer);
  }

  async get(id: string) {
    return toStoredRelease(await findByIdOrFail(this.model, id));
  }

  create(input: CreateReleaseDto) {
    return this.editor.createRelease(input);
  }

  update(id: string | Types.ObjectId, input: UpdateReleaseDto) {
    return this.editor.updateRelease(id, input);
  }

  delete(id: string | Types.ObjectId, revision: number) {
    return this.editor.deleteRelease(id, revision);
  }

  async getPage(
    { year, month, film, distributor, withFlyers, omitStats, ...params }: ReleaseQueryDto,
    userId?: string
  ) {
    const filters: FilterQuery<Release> = {};

    if (year && month) {
      const boundary = (year: number, month: number) => [year, String(month).padStart(2, '0'), '00'].join('-');
      filters.date = {
        $gte: boundary(year, month),
        $lt: month === 12 ? boundary(year + 1, 1) : boundary(year, month + 1),
      };
    }
    if (film) filters['film.title'] = getRegex(film);
    const id = distributor ? new Types.ObjectId(distributor) : undefined;
    if (id) filters.distributors = id;
    const { data, totalRecords, stats } = await this.page<ReleaseDetailsRow>(
      params,
      filters,
      [
        { $lookup: { from: 'distributors', localField: 'distributors', foreignField: '_id', as: 'distributors' } },
        {
          $project: {
            date: 1,
            revision: 1,
            releaseType: 1,
            note: 1,
            film: 1,
            'distributors._id': 1,
            'distributors.name': 1,
            'distributors.logo': 1,
            'distributors.flyerProbability': 1,
            'distributors.pastReleasesCount': 1,
          },
        },
      ],
      id && { id, year, withFlyers: !!withFlyers, omitStats: !!omitStats }
    );
    return { data: await this.catalog.withFlyers(data.map(toRelease), userId, toSmallFlyer), totalRecords, stats };
  }

  async getOptions({ film, ...params }: ReleaseOptionsQueryDto): Promise<PageDto<ReleaseOptionDto>> {
    const title = getRegex(film);
    const { data, totalRecords } = await this.page<ReleaseOptionRow>(params, { 'film.title': title }, [
      { $project: { date: 1, releaseType: 1, note: 1, 'film.title': 1, 'film.originalTitle': 1 } },
    ]);
    return { data: data.map(withStringId), totalRecords };
  }

  private async page<T>(
    params: PageParams,
    filters: FilterQuery<Release>,
    details: PipelineStage.FacetPipelineStage[],
    distributor?: DistributorFilter
  ) {
    const { 'film.title': title, ...releaseFilters } = filters;
    const includeStats = distributor && !distributor.omitStats;
    const year = distributor?.year;
    const pageFilters: FilterQuery<Release> = {};
    if (year && !releaseFilters.date) pageFilters.date = { $gte: year + '-01-00', $lte: year + '-12-31' };
    if (distributor?.withFlyers) pageFilters.flyerCount = { $gt: 0 };
    if (!includeStats) Object.assign(releaseFilters, pageFilters);
    // A title search starts with films so only matching IDs reach the releases index.
    const source: PipelineStage[] = title
      ? [
          { $match: { title } },
          { $project: filmSummaryFields },
          { $replaceWith: { film: '$$ROOT' } },
          { $lookup: { from: 'releases', localField: 'film._id', foreignField: 'film', as: 'release' } },
          { $unwind: '$release' },
          { $replaceWith: { $mergeObjects: ['$release', { film: '$film' }] } },
          { $match: releaseFilters },
        ]
      : [{ $match: releaseFilters }];
    const data: PipelineStage.FacetPipelineStage[] = [
      ...(includeStats ? [{ $match: pageFilters }] : []),
      ...(title ? [] : filmSummaryLookup),
      { $sort: { date: distributor ? -1 : 1, 'film.title': 1, _id: 1 } },
      { $skip: params.first },
      { $limit: params.rows },
      ...details,
    ];
    const pipeline = [...source, ...(includeStats ? distributorPage(distributor.id, data) : pageFacet(data))];
    type Result = PageDto<T> & { stats?: DistributorReleaseStatsDto };
    const aggregate = title ? this.films.aggregate<Result>(pipeline) : this.model.aggregate<Result>(pipeline);
    const [page] = await aggregate.collation({ locale: 'pl', strength: 1 }).exec();
    if (page.stats && distributor) {
      page.totalRecords = page.stats.years.reduce(
        (count, item) =>
          distributor.year && item.year !== distributor.year
            ? count
            : count + (distributor.withFlyers ? item.withFlyers : item.releases),
        0
      );
    }
    return page;
  }
}
