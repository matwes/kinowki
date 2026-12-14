import { Injectable } from '@angular/core';
import { CreateFilmDto, FilmDto, FilmWithReleasesDto, UpdateFilmDto } from '@kinowki/shared';
import { CrudService } from './crud.service';

@Injectable({
  providedIn: 'root',
})
export class FilmService extends CrudService<FilmDto, CreateFilmDto, UpdateFilmDto, FilmWithReleasesDto> {
  name = 'film';
}
