import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type FilterQuery, type Model, type PipelineStage, Types } from 'mongoose';

import type {
  CatalogFilmDto,
  FilmEditDto,
  FilmQueryDto,
  PageDto,
  PageParams,
  SaveFilmDto,
  UpdateFilmDto,
} from '@kinowki/shared';

import { CatalogService } from '../catalog-read/catalog.service';
import { FilmEditorService } from '../catalog-write/film-editor.service';
import { pageFacet } from '../utils/page-facet';
import { getRegex } from '../utils/regex';
import { Film } from './film.schema';
import { type CatalogFilmRow, toCatalogFilm, toFilmDto } from './film-dto';

const fields = {
  _id: 1,
  revision: 1,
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

  private find(id: string) {
    return this.model
      .findById(id)
      .lean()
      .orFail(() => new NotFoundException())
      .exec();
  }

  async get(id: string) {
    return toFilmDto(await this.find(id));
  }

  async getForEdit(id: string): Promise<FilmEditDto> {
    const film = await this.find(id);
    return { ...toCatalogFilm(film), releases: await this.catalog.releasesForFilms([id]) };
  }

  create(input: SaveFilmDto) {
    return this.editor.create(input);
  }

  update(id: string | Types.ObjectId, input: UpdateFilmDto) {
    return this.editor.update(id, input);
  }

  delete(id: string | Types.ObjectId, revision: number, releaseIds: string[] = []) {
    return this.editor.deleteFilm(id, revision, releaseIds);
  }

  async getPage({ title, genres, letter, ...params }: FilmQueryDto, userId?: string) {
    const pattern = title && getRegex(title);
    const filters: FilterQuery<Film> = {
      ...(letter ? { firstLetter: letter.toUpperCase() } : {}),
      ...(pattern ? { $or: [{ title: pattern }, { originalTitle: pattern }] } : {}),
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
      ? pageFacet([...page, { $project: fields }])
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

  async filmWithGroupName(id: string) {
    const [row] = await this.model
      .aggregate<CatalogFilmRow & { groupName?: string }>([
        { $match: { _id: new Types.ObjectId(id) } },
        { $lookup: { from: 'filmgroups', localField: 'group', foreignField: '_id', as: 'groups' } },
        { $project: { ...fields, groupName: { $first: '$groups.name' } } },
      ])
      .exec();
    if (!row) throw new NotFoundException(`film #${id} not found`);
    return { film: toCatalogFilm(row), groupName: row.groupName };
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
