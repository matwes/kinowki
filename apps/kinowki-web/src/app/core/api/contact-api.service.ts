import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { ContactDto } from '@kinowki/shared';
import { apiUrl } from './api-url';

@Service()
export class ContactApiService {
  private readonly http = inject(HttpClient);

  send(contact: ContactDto, image?: File) {
    const body = new FormData();
    for (const [key, value] of Object.entries(contact)) {
      if (value) body.set(key, value);
    }
    if (image) body.set('image', image);
    return this.http.post<void>(apiUrl('contact'), body);
  }
}
