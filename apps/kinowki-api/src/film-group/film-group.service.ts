import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, type Types } from 'mongoose';

import { CreateFilmGroupDto, FilmGroupDto, UpdateFilmGroupDto } from '@kinowki/shared';
import { CatalogWrites } from '../catalog-write/catalog-writes';
import { Film } from '../film/film.schema';
import { CrudService } from '../utils';
import { FilmGroup } from './film-group.schema';

@Injectable()
export class FilmGroupService extends CrudService<FilmGroup, FilmGroupDto, CreateFilmGroupDto, UpdateFilmGroupDto> {
  name = 'film group';
  sortKey = 'name';

  constructor(
    @InjectModel(FilmGroup.name) model: Model<FilmGroup>,
    @InjectModel(Film.name) private readonly films: Model<Film>,
    private readonly writes: CatalogWrites
  ) {
    super(model);
  }

  override async delete(id: string | Types.ObjectId) {
    const deleted = await this.writes.remove(this.model, id, (session) =>
      this.films.updateMany({ group: id }, { $unset: { group: 1 } }, { session }).exec()
    );
    return deleted.toObject<FilmGroupDto>();
  }
}
