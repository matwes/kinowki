import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { FilterQuery, Model, PipelineStage, Types } from 'mongoose';
import type { z } from 'zod';

import type { CatalogFilmDto, SaveFilmDto, FilmDto, PageDto, PageParams, UpdateFilmDto } from '@kinowki/shared';

import { CatalogService } from '../catalog-read/catalog.service';
import { FilmEditorService } from '../catalog-write/film-editor.service';
import { getRegex } from '../utils/regex';
import type { filmQuery } from '../validation/schemas';
import { Film } from './film.schema';

type CatalogFilmRow = Omit<Film, 'description'> & { _id: Types.ObjectId };

function toCatalogFilm({ _id, group, ...film }: CatalogFilmRow): CatalogFilmDto {
  return { ...film, _id: _id.toString(), group: group?.toString() };
}

const fields = {
  _id: 1,
  title: 1,
  originalTitle: 1,
  firstLetter: 1,
  year: 1,
  genres: 1,
  imdb: 1,
  group: 1,
} as const satisfies Record<keyof CatalogFilmRow, 1>;
const collation = { locale: 'pl', strength: 1 };

@Injectable()
export class FilmService {
  constructor(
    private readonly catalog: CatalogService,
    @InjectModel(Film.name) private readonly model: Model<Film>,
    private readonly editor: FilmEditorService
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<FilmDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  create(input: SaveFilmDto) {
    return this.editor.create(input);
  }

  update(id: string | Types.ObjectId, input: Omit<UpdateFilmDto, '_id'>) {
    return this.editor.update(id, input);
  }

  delete(id: string | Types.ObjectId, releaseIds: string[] = []) {
    return this.editor.deleteFilm(id, releaseIds);
  }

  async getPage({ title, genres, letter, ...params }: z.infer<typeof filmQuery>, userId?: string) {
    const filters: FilterQuery<Film> = {
      ...(letter ? { firstLetter: letter.toUpperCase() } : {}),
      ...(title
        ? { $or: [{ title: { $regex: getRegex(title) } }, { originalTitle: { $regex: getRegex(title) } }] }
        : {}),
      ...(genres ? { genres: { $all: genres } } : {}),
    };
    const { data, totalRecords } = await this.page(params, filters);
    return { data: await this.catalog.withReleases(data, userId), totalRecords };
  }

  private async page({ first, rows }: PageParams, filters: FilterQuery<Film>): Promise<PageDto<CatalogFilmDto>> {
    const page: PipelineStage.FacetPipelineStage[] = [
      { $sort: { title: 1, _id: 1 } },
      { $skip: first },
      { $limit: rows },
    ];
    // Share the expensive text scan. For indexed lists, keep sorting and pagination before the facet.
    const stages: PipelineStage[] = filters.$or
      ? [
          { $facet: { data: [...page, { $project: fields }], count: [{ $count: 'total' }] } },
          { $project: { data: 1, totalRecords: { $ifNull: [{ $first: '$count.total' }, 0] } } },
        ]
      : [
          ...page,
          { $facet: { data: [{ $project: fields }] } },
          {
            $unionWith: {
              coll: this.model.collection.name,
              pipeline: [{ $match: filters }, { $count: 'totalRecords' }],
            },
          },
          { $group: { _id: null, data: { $max: '$data' }, totalRecords: { $sum: '$totalRecords' } } },
          { $unset: '_id' },
        ];
    const [result] = await this.model
      .aggregate<PageDto<CatalogFilmRow>>([{ $match: filters }, ...stages])
      .collation(collation)
      .exec();
    return { ...result, data: result.data.map(toCatalogFilm) };
  }

  async catalogFilm(id: string) {
    const film = await this.model.findById(id, fields).lean<CatalogFilmRow>().exec();
    if (!film) throw new NotFoundException(`film #${id} not found`);
    return toCatalogFilm(film);
  }

  async forGroup(id: string) {
    const films = await this.model
      .find({ group: id }, fields)
      .sort({ title: 1, _id: 1 })
      .collation(collation)
      .lean<CatalogFilmRow[]>()
      .exec();
    return films.map(toCatalogFilm);
  }
}
