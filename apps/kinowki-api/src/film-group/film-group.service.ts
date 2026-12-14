import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import type {
  PageParams,
  CreateFilmGroupDto,
  FilmGroupDetailsDto,
  FilmGroupDto,
  UpdateFilmGroupDto,
} from '@kinowki/shared';

import { CatalogService } from '../catalog-read/catalog.service';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Film } from '../film/film.schema';
import { FilmService } from '../film/film.service';
import { namedPage } from '../utils/named-page';
import { FilmGroup } from './film-group.schema';

@Injectable()
export class FilmGroupService {
  constructor(
    private readonly catalog: CatalogService,
    private readonly filmService: FilmService,
    @InjectModel(FilmGroup.name) private readonly model: Model<FilmGroup>,
    @InjectModel(Film.name) private readonly films: Model<Film>,
    private readonly writes: CatalogWrites
  ) {}

  get(id: string) {
    return this.model
      .findById(id)
      .lean<FilmGroupDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  async forFilm(id: string, userId?: string): Promise<FilmGroupDetailsDto> {
    const film = await this.filmService.catalogFilm(id);
    const group = film.group;
    const members = group ? await this.filmService.forGroup(group) : [film];
    const films = await this.catalog.withReleases(members, userId);
    films.sort((a, b) => a.year - b.year || (a.releases[0]?.date ?? '').localeCompare(b.releases[0]?.date ?? ''));
    return { group: { id: group ?? film._id, name: group ? 'collection' : film.title, virtual: !group }, films };
  }

  getPage(page: PageParams) {
    return namedPage(this.model, page);
  }

  async create(input: CreateFilmGroupDto) {
    return (await this.model.create(input)).toObject<FilmGroupDto>();
  }

  update(id: string, input: Omit<UpdateFilmGroupDto, '_id'>) {
    return this.model
      .findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true })
      .lean<FilmGroupDto>()
      .orFail(() => new NotFoundException())
      .exec();
  }

  async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, (session) =>
      this.films.updateMany({ group: id }, { $unset: { group: 1 } }, { session }).exec()
    );
    return deleted.toObject<FilmGroupDto>();
  }
}
