import { HttpClient } from '@angular/common/http';
import { inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { shareReplay, Subject, tap } from 'rxjs';

import type {
  ApiResponseDto,
  CatalogRecord,
  CatalogRevision,
  NamedQueryDto,
  PageParams,
  PageResponseDto,
} from '@kinowki/shared';

import { allPages, queryParams } from './pagination';

export abstract class NamedCatalogApi<
  Item extends CatalogRecord & { name: string },
  Input,
  Query extends NamedQueryDto = NamedQueryDto,
  Response extends PageResponseDto<Item> = PageResponseDto<Item>,
> {
  protected readonly http = inject(HttpClient);
  protected abstract readonly url: string;
  private readonly created = new Subject<Item>();
  readonly created$ = this.created.asObservable();

  // Each editor page loads its options once, including additions made in nested dialogs.
  options(compare: (a: Item, b: Item) => number = (a, b) => a.name.localeCompare(b.name, 'pl')) {
    const items = signal<Item[]>([]);
    const load = () =>
      this.getAll().pipe(
        tap(({ data }) => items.set(data)),
        shareReplay({ bufferSize: 1, refCount: true })
      );
    this.created$
      .pipe(takeUntilDestroyed())
      .subscribe((item) => items.update((current) => [...current, item].sort(compare)));
    return {
      items: items.asReadonly(),
      load$: load(),
      invalidate() {
        this.load$ = load();
      },
    };
  }

  getPage(params: Query | PageParams) {
    return this.http.get<Response>(this.url, { params: queryParams(params) });
  }

  getAll() {
    return allPages((page) => this.getPage(page));
  }

  create(input: Input) {
    return this.http.post<ApiResponseDto<Item>>(this.url, input).pipe(tap(({ data }) => this.created.next(data)));
  }

  update(id: string, input: Input & CatalogRevision) {
    return this.http.put<ApiResponseDto<Item>>(this.url + '/' + id, input);
  }

  delete({ _id: id, revision }: CatalogRecord) {
    return this.http.delete<ApiResponseDto<Item>>(this.url + '/' + id, { body: { revision } });
  }
}
