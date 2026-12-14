import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types, type PipelineStage } from 'mongoose';

import type {
  PageParams,
  PageDto,
  CreateReleaseDto,
  ReleaseDto,
  ReleaseOptionDto,
  StoredReleaseDto,
  UpdateReleaseDto,
} from '@kinowki/shared';

import { CrudService } from '../utils';
import { Film } from '../film/film.schema';
import { Release } from './release.schema';

@Injectable()
export class ReleaseService extends CrudService<Release, StoredReleaseDto, CreateReleaseDto, UpdateReleaseDto> {
  name = 'release';
  sortKey = 'date';

  constructor(
    @InjectModel(Release.name) model: Model<Release>,
    @InjectModel(Film.name) private readonly films: Model<Film>
  ) {
    super(model);
  }

  getAllWithFilms(params: PageParams, filters: FilterQuery<Release>, revertDateSort = false) {
    return this.page<ReleaseDto>(params, filters, revertDateSort, [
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
  }

  getOptions(params: PageParams, title: RegExp) {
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

  async getDistributorsStats(distributorId: Types.ObjectId) {
    const today = new Date().toISOString().slice(0, 10);

    const data: {
      releasesCount: number;
      totalPastReleases: number;
      totalPastWithFlyers: number;
      firstYear: number;
      lastYear: number;
    } = (
      await this.model.aggregate([
        { $match: { distributors: distributorId } },
        {
          $facet: {
            all: [{ $count: 'releasesCount' }],
            past: [{ $match: { date: { $lt: today } } }, { $count: 'totalPastReleases' }],
            pastWithFlyers: [
              { $match: { date: { $lt: today } } },
              { $lookup: { from: 'flyers', localField: '_id', foreignField: 'releases', as: 'flyers' } },
              { $match: { 'flyers.0': { $exists: true } } },
              { $count: 'totalPastWithFlyers' },
            ],
            years: [
              {
                $group: {
                  _id: null,
                  first: { $min: { $substr: ['$date', 0, 4] } },
                  last: { $max: { $substr: ['$date', 0, 4] } },
                },
              },
            ],
          },
        },
        {
          $project: {
            releasesCount: { $ifNull: [{ $arrayElemAt: ['$all.releasesCount', 0] }, 0] },
            totalPastReleases: { $ifNull: [{ $arrayElemAt: ['$past.totalPastReleases', 0] }, 0] },
            totalPastWithFlyers: { $ifNull: [{ $arrayElemAt: ['$pastWithFlyers.totalPastWithFlyers', 0] }, 0] },
            firstYear: {
              $cond: [{ $gt: [{ $size: '$years' }, 0] }, { $toInt: { $arrayElemAt: ['$years.first', 0] } }, null],
            },
            lastYear: {
              $cond: [{ $gt: [{ $size: '$years' }, 0] }, { $toInt: { $arrayElemAt: ['$years.last', 0] } }, null],
            },
          },
        },
      ])
    )[0];

    return data;
  }

  async getDistributorFlyerProbability(distributorId: Types.ObjectId) {
    const today = new Date().toISOString().slice(0, 10);

    const data: { _id: Types.ObjectId; hasFlyer: boolean }[] = await this.model.aggregate([
      { $match: { distributors: { $in: [distributorId] }, date: { $lt: today } } },
      { $sort: { date: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'flyers', localField: '_id', foreignField: 'releases', as: 'flyers' } },
      { $project: { hasFlyer: { $gt: [{ $size: '$flyers' }, 0] } } },
    ]);

    return data.length ? Math.floor((data.filter((release) => release.hasFlyer).length / data.length) * 100) : 0;
  }
}
