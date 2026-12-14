import { Injectable } from '@angular/core';
import { SaveFilmDto, FilmDto, FilmWithReleasesDto, UpdateFilmDto } from '@kinowki/shared';
import { CrudService } from './crud.service';

@Injectable({
  providedIn: 'root',
})
export class FilmService extends CrudService<FilmDto, SaveFilmDto, UpdateFilmDto, FilmWithReleasesDto> {
  name = 'film';

  deleteWithReleases(film: FilmWithReleasesDto) {
    return this.httpClient.delete<{ message: string; data: FilmDto }>(this.url + '/' + film._id, {
      body: { releaseIds: film.releases.map((release) => release._id) },
    });
  }
}
