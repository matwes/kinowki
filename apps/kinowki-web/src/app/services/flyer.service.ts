import { Injectable } from '@angular/core';
import {
  CreateFlyerDto,
  FlyerHighlightDto,
  StoredFlyerDto,
  FlyerWithStatusesDto,
  UpdateFlyerDto,
} from '@kinowki/shared';
import { CrudService } from './crud.service';

@Injectable({
  providedIn: 'root',
})
export class FlyerService extends CrudService<StoredFlyerDto, CreateFlyerDto, UpdateFlyerDto, FlyerWithStatusesDto> {
  name = 'flyer';

  getHighlight() {
    return this.httpClient.get<{ message: string; data: FlyerHighlightDto[] }>(`${this.url}/highlight`);
  }
}
