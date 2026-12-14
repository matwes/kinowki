import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import type { UserOfferDto } from '@kinowki/shared';

import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UserOfferService {
  private readonly httpClient = inject(HttpClient);

  private readonly name = 'user-offer';

  getUserOffers() {
    return this.httpClient.get<{
      message: string;
      data: UserOfferDto;
    }>(`${environment.apiUrl}/${this.name}`);
  }
}
