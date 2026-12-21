import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map, tap, type Observable } from 'rxjs';

import {
  type AdminFlyerSizeDto,
  type ApiResponseDto,
  type CreateFlyerSizeDto,
  type FlyerSizeDto,
  type UpdateFlyerSizeDto,
  compareFlyerSizes,
  flyerSizeLabel,
} from '@kinowki/shared';

import { apiUrl } from './api-url';

@Service()
export class FlyerSizeApiService {
  private readonly http = inject(HttpClient);
  private readonly url = apiUrl('flyer-size');
  private expires = 0;
  private readonly requested = signal(false);
  private readonly sizes = rxResource({
    params: () => this.requested() || undefined,
    stream: () =>
      this.http.get<ApiResponseDto<FlyerSizeDto[]>>(this.url).pipe(
        map(({ data }) => data),
        tap(() => this.remember())
      ),
  });
  private readonly items = computed(() => (this.sizes.hasValue() ? this.sizes.value() : []));
  readonly error = this.sizes.error;
  readonly unavailable = computed(() => !this.sizes.hasValue());
  readonly defaultId = computed(() => this.items().find((size) => size.isDefault)?._id ?? null);
  readonly options = computed(() => this.items().map((size) => ({ value: size._id, label: flyerSizeLabel(size) })));
  readonly labels = computed(() => new Map(this.options().map(({ value, label }) => [value, label])));

  private remember() {
    this.expires = Date.now() + 5 * 60_000;
  }

  load() {
    if (this.sizes.isLoading() || (this.sizes.hasValue() && Date.now() < this.expires)) return;
    if (this.requested()) this.sizes.reload();
    else this.requested.set(true);
  }

  getAdmin() {
    return this.http.get<ApiResponseDto<AdminFlyerSizeDto[]>>(this.url + '/admin').pipe(
      map(({ data }) => data),
      tap((sizes) => {
        this.remember();
        this.sizes.set(sizes);
      })
    );
  }

  private saved(request: Observable<ApiResponseDto<FlyerSizeDto>>) {
    return request.pipe(
      map(({ data }) => data),
      tap(() => {
        this.requested.set(false);
        this.sizes.set(undefined);
      })
    );
  }

  create(input: CreateFlyerSizeDto) {
    return this.http.post<ApiResponseDto<FlyerSizeDto>>(this.url, input).pipe(
      map(({ data }) => data),
      tap((size) => {
        if (this.sizes.hasValue()) this.sizes.set([...this.sizes.value(), size].sort(compareFlyerSizes));
      })
    );
  }

  update(id: string, input: UpdateFlyerSizeDto) {
    return this.saved(this.http.put<ApiResponseDto<FlyerSizeDto>>(this.url + '/' + id, input));
  }

  delete({ _id: id, revision }: FlyerSizeDto) {
    return this.saved(this.http.delete<ApiResponseDto<FlyerSizeDto>>(this.url + '/' + id, { body: { revision } }));
  }
}
