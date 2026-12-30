import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, PipelineStage } from 'mongoose';

import {
  optionalReverseTypes,
  type CatalogAuditQueryDto,
  type CatalogIssueDto,
  type PageDto,
  type PageParams,
} from '@kinowki/shared';
import { Distributor } from '../distributor/distributor.schema';
import { Film } from '../film/film.schema';
import { Flyer } from '../flyer/flyer.schema';
import { scan } from '../flyer/scan';
import { pageFacet } from '../utils/page-facet';

const filmResults: PipelineStage[] = [
  { $sort: { year: -1, title: 1, _id: 1 } },
  { $project: { kind: { $literal: 'film' }, name: '$title', originalTitle: 1, year: 1 } },
];

const flyerFields = { kind: { $literal: 'flyer' }, name: '$sortName', date: '$sortDate' };

// A recorded 'blank' confirms an unprinted side, unlike a missing or empty path.
const recordedSides = {
  $filter: {
    input: { $ifNull: ['$images', []] },
    as: 'side',
    cond: { $and: [{ $eq: [{ $type: '$$side.original' }, 'string'] }, { $ne: ['$$side.original', ''] }] },
    limit: 2,
  },
};

const incompleteScans = {
  $expr: {
    $lt: [{ $size: recordedSides }, { $cond: [{ $in: ['$type', optionalReverseTypes] }, 1, 2] }],
  },
};

// Match actual file paths. A blank side or two references on the same flyer are not duplicates.
function sharedScans(): PipelineStage[] {
  return [
    { $unwind: '$images' },
    { $match: { 'images.original': scan } },
    {
      $set: {
        file: { $regexFind: { input: '$images.original', regex: /^(?:https:\/\/cdn\.kinowki\.pl\/)?\/*([^?#]+)/ } },
      },
    },
    { $match: { file: { $ne: null } } },
    {
      $group: {
        _id: { $first: '$file.captures' },
        flyers: { $addToSet: { id: '$_id', name: '$sortName', date: '$sortDate' } },
      },
    },
    { $match: { 'flyers.1': { $exists: true } } },
    { $unwind: '$flyers' },
    { $sort: { _id: 1 } },
    {
      $group: {
        _id: '$flyers.id',
        name: { $first: '$flyers.name' },
        date: { $first: '$flyers.date' },
        paths: { $push: '$_id' },
      },
    },
    { $set: { kind: 'flyer' } },
    { $sort: { 'paths.0': 1, _id: 1 } },
  ];
}

async function page<T>(model: Model<T>, { first, rows }: PageParams, stages: PipelineStage[]) {
  const [result] = await model
    .aggregate<PageDto<CatalogIssueDto>>([
      ...stages,
      ...pageFacet([{ $skip: first }, { $limit: rows }, { $set: { _id: { $toString: '$_id' } } }]),
    ])
    .exec();
  return result;
}

@Injectable()
export class CatalogAuditService {
  constructor(
    @InjectModel(Film.name) private readonly films: Model<Film>,
    @InjectModel(Distributor.name) private readonly distributors: Model<Distributor>,
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>
  ) {}

  getPage(query: CatalogAuditQueryDto) {
    const { check, year } = query;
    switch (check) {
      case 'imdb':
      case 'filmweb':
      case 'genres':
        return page(this.films, query, [
          { $match: check === 'genres' ? { 'genres.0': { $exists: false } } : { [check]: { $in: [null, 0] } } },
          ...filmResults,
        ]);
      case 'releases':
        return page(this.films, query, [
          {
            $lookup: {
              from: 'releases',
              localField: '_id',
              foreignField: 'film',
              pipeline: [{ $limit: 1 }, { $project: { _id: 0, film: 1 } }],
              as: 'releases',
            },
          },
          { $match: { 'releases.0': { $exists: false } } },
          ...filmResults,
        ]);
      case 'logo':
        return page(this.distributors, query, [
          { $match: { logo: { $in: [null, ''] } } },
          { $sort: { releasesCount: -1, name: 1, _id: 1 } },
          { $project: { kind: { $literal: 'distributor' }, name: 1, revision: { $ifNull: ['$revision', 0] } } },
        ]);
      case 'duplicates':
        return page(this.flyers, query, sharedScans());
      case 'hq':
        // Without a separate thumbnail the original is itself the low-resolution scan.
        return page(this.flyers, query, [
          { $unwind: '$images' },
          { $match: { 'images.original': scan, 'images.thumbnail': { $in: [null, ''] } } },
          {
            $group: {
              _id: '$_id',
              sortName: { $first: '$sortName' },
              sortDate: { $first: '$sortDate' },
              paths: { $addToSet: '$images.original' },
            },
          },
          { $sort: { sortDate: -1, _id: 1 } },
          { $project: { ...flyerFields, paths: 1 } },
        ]);
      case 'mini':
        // Only the browser checks CDN availability, on explicit request for one year.
        return page(this.flyers, query, [
          {
            $match: {
              sortDate: { $gte: year + '-01-00', $lte: year + '-12-31' },
              images: { $elemMatch: { original: scan } },
            },
          },
          { $sort: { sortDate: -1, _id: 1 } },
          { $project: { ...flyerFields, paths: '$images.original' } },
        ]);
      case 'scans':
      case 'size':
        return page(this.flyers, query, [
          { $match: check === 'size' ? { size: null } : incompleteScans },
          { $sort: { sortDate: -1, _id: 1 } },
          { $project: flyerFields },
        ]);
    }
  }
}
