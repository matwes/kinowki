import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import type {
  CreateFilmGroupDto,
  FilmGroupDetailsDto,
  FilmGroupDto,
  NamedQueryDto,
  UpdateFilmGroupDto,
} from '@kinowki/shared';

import { toGalleryFlyer } from '../catalog-read/catalog-dto';
import { CatalogService } from '../catalog-read/catalog.service';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Film } from '../film/film.schema';
import { FilmService } from '../film/film.service';
import { namedPage, toNamedDto, updateNamed } from '../utils/named-page';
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

  async get(id: string): Promise<FilmGroupDto> {
    const row = await this.model
      .findById(id)
      .lean()
      .orFail(() => new NotFoundException())
      .exec();
    return toNamedDto(row);
  }

  async forFilm(id: string, userId?: string): Promise<FilmGroupDetailsDto> {
    const { film, groupName } = await this.filmService.filmWithGroupName(id);
    const group = film.group;
    const members = group ? await this.filmService.forGroup(group) : [film];
    const films = await this.catalog.withReleases(members, userId, toGalleryFlyer);
    films.sort((a, b) => a.year - b.year || (a.releases[0]?.date ?? '').localeCompare(b.releases[0]?.date ?? ''));
    return { group: { id: group ?? film._id, name: groupName ?? film.title, virtual: !group }, films };
  }

  getPage(page: NamedQueryDto) {
    return namedPage(this.model, page, toNamedDto);
  }

  async create(input: CreateFilmGroupDto): Promise<FilmGroupDto> {
    return toNamedDto(await this.model.create(input));
  }

  async update(id: string, input: UpdateFilmGroupDto): Promise<FilmGroupDto> {
    const row = await this.writes.run((session) =>
      updateNamed(this.model, id, input.revision, { name: input.name }, session)
    );
    return toNamedDto(row);
  }

  async delete(id: string | Types.ObjectId, revision: number): Promise<FilmGroupDto> {
    const deleted = await this.writes.remove(
      this.model,
      id,
      (session) =>
        this.films.updateMany({ group: id }, { $unset: { group: 1 }, $inc: { revision: 1 } }, { session }).exec(),
      revision
    );
    return toNamedDto(deleted);
  }
}
