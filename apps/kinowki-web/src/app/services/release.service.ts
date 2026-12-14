import { Injectable } from '@angular/core';
import {
  CreateReleaseDto,
  StoredReleaseDto,
  ReleaseOptionDto,
  ReleaseWithFlyersDto,
  UpdateReleaseDto,
} from '@kinowki/shared';
import { CrudService } from './crud.service';

@Injectable({
  providedIn: 'root',
})
export class ReleaseService extends CrudService<
  StoredReleaseDto,
  CreateReleaseDto,
  UpdateReleaseDto,
  ReleaseWithFlyersDto
> {
  name = 'release';

  getOptions(title: string, first: number, rows?: number) {
    return this.getPages<ReleaseOptionDto>(this.url + '/options', { first, rows, filters: { film: { value: title } } });
  }
}
