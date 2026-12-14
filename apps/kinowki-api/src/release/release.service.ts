import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, type Model, Types, type PipelineStage } from 'mongoose';
import type { z } from 'zod';

import type {
  PageParams,
  PageDto,
  CreateReleaseDto,
  ReleaseDto,
  ReleaseOptionDto,
  StoredReleaseDto,
  UpdateReleaseDto,
} from '@kinowki/shared';

import { CatalogService } from '../catalog-read/catalog.service';
import { FilmEditorService } from '../catalog-write/film-editor.service';
import { Film } from '../film/film.schema';
import { getRegex } from '../utils/regex';
import type { releaseQuery, releaseOptionsQuery } from '../validation/schemas';
import { Release } from './release.schema';

@Injectable()
export class ReleaseService {
  constructor(
    private readonly catalog: CatalogService,
    @InjectModel(Release.name) private readonly model: Model<Release>,
    @InjectModel(Film.name) private readonly films: Model<Film>,
    private readonly editor: FilmEditorService
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<StoredReleaseDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  create(input: CreateReleaseDto) {
    return this.editor.createRelease(input);
  }

  update(id: string | Types.ObjectId, input: Omit<UpdateReleaseDto, '_id'>) {
    return this.editor.updateRelease(id, input);
  }

  delete(id: string | Types.ObjectId) {
    return this.editor.deleteRelease(id);
  }

  async getPage({ year, month, film, distributor, ...params }: z.infer<typeof releaseQuery>, userId?: string) {
    const filters: FilterQuery<Release> = {};

    if (year && month) {
      const boundary = (year: number, month: number) => [year, String(month).padStart(2, '0'), '00'].join('-');
      filters.date = {
        $gte: boundary(year, month),
        $lt: month === 12 ? boundary(year + 1, 1) : boundary(year, month + 1),
      };
    }
    if (film) filters['film.title'] = getRegex(film);
    if (distributor) filters.distributors = new Types.ObjectId(distributor);
    const { data, totalRecords } = await this.page<ReleaseDto>(params, filters, Boolean(distributor), [
      { $lookup: { from: 'distributors', localField: 'distributors', foreignField: '_id', as: 'distributors' } },
      {
        $project: {
          date: 1,
          releaseType: 1,
          note: 1,
          film: 1,
          'distributors._id': 1,
          'distributors.name': 1,
          'distributors.flyerProbability': 1,
        },
      },
    ]);
    return { data: await this.catalog.withFlyers(data, userId), totalRecords };
  }

  getOptions({ film, ...params }: z.infer<typeof releaseOptionsQuery>) {
    const title = getRegex(film);
    return this.page<ReleaseOptionDto>(params, { 'film.title': title }, false, [
      { $project: { date: 1, releaseType: 1, note: 1, 'film.title': 1, 'film.originalTitle': 1 } },
    ]);
  }

  private async page<T>(
    params: PageParams,
    filters: FilterQuery<Release>,
    revertDateSort: boolean,
    details: PipelineStage.FacetPipelineStage[]
  ) {
    const { 'film.title': title, ...releaseFilters } = filters;
    // A title search starts with films so only matching IDs reach the releases index.
    const source: PipelineStage[] = title
      ? [
          { $match: { title } },
          { $project: { title: 1, originalTitle: 1, year: 1, imdb: 1 } },
          { $lookup: { from: 'releases', localField: '_id', foreignField: 'film', as: 'release' } },
          { $unwind: '$release' },
          {
            $replaceWith: {
              $mergeObjects: [
                '$release',
                {
                  film: { _id: '$_id', title: '$title', originalTitle: '$originalTitle', year: '$year', imdb: '$imdb' },
                },
              ],
            },
          },
          { $match: releaseFilters },
        ]
      : [
          { $match: releaseFilters },
          { $lookup: { from: 'films', localField: 'film', foreignField: '_id', as: 'film' } },
          { $set: { film: { $ifNull: [{ $first: '$film' }, null] } } },
          { $unset: ['film.description', 'film.firstLetter', 'film.group', 'film.genres', 'film.__v'] },
        ];
    const pipeline: PipelineStage[] = [
      ...source,
      {
        $facet: {
          count: [{ $count: 'total' }],
          data: [
            { $sort: { date: revertDateSort ? -1 : 1, 'film.title': 1, _id: 1 } },
            { $skip: params.first },
            { $limit: params.rows },
            ...details,
          ],
        },
      },
      { $project: { data: 1, totalRecords: { $ifNull: [{ $first: '$count.total' }, 0] } } },
    ];
    const aggregate = title ? this.films.aggregate<PageDto<T>>(pipeline) : this.model.aggregate<PageDto<T>>(pipeline);
    const [page] = await aggregate.collation({ locale: 'pl', strength: 1 }).exec();
    return page;
  }
}
