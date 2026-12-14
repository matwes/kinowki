import type { PageResponseDto } from '@kinowki/shared';
import { EMPTY, expand, reduce } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import type { TableLazyLoadEvent } from '@openng/optimus-ui/table';
import { notEmpty } from '../utils/not-empty';
import { environment } from '../../environments/environment';
import { inject } from '@angular/core';

export abstract class CrudService<Model, CreateDto, UpdateDto, ListItem = Model> {
  protected readonly httpClient = inject(HttpClient);

  abstract name: string;

  get url() {
    return `${environment.apiUrl}/${this.name}`;
  }

  create(createDto: CreateDto) {
    return this.httpClient.post<{ message: string; data: Model }>(this.url, createDto);
  }

  update(id: string, updateDto: UpdateDto) {
    return this.httpClient.put<{ message: string; data: Model }>(`${this.url}/${id}`, updateDto);
  }

  getAll(params?: TableLazyLoadEvent) {
    return this.getPages<ListItem>(this.url, params);
  }

  protected getPages<T>(url: string, params?: TableLazyLoadEvent) {
    const pageSize = params?.rows || 100;
    const query = this.buildQueryParams({ ...params, rows: pageSize });
    const page = (first: number) =>
      this.httpClient.get<PageResponseDto<T>>(url, {
        params: query.set('first', first),
      });
    const start = params?.first ?? 0;
    if (params?.rows) return page(start);
    // Selectors and calendar views require all matches, even when the API caps a page.
    return page(start).pipe(
      expand((result, index) => {
        const next = start + (index + 1) * pageSize;
        return result.data.length && next < result.totalRecords ? page(next) : EMPTY;
      }),
      reduce((all, result) => ({ ...result, data: all.data.concat(result.data) }))
    );
  }

  get(id: string) {
    return this.httpClient.get<{ message: string; data: Model }>(`${this.url}/${id}`);
  }

  delete(id: string) {
    return this.httpClient.delete<{ message: string; data: Model }>(`${this.url}/${id}`);
  }

  protected buildQueryParams(params?: TableLazyLoadEvent): HttpParams {
    let httpParams = new HttpParams();

    if (!params) {
      return httpParams;
    }

    if (params.first != null) {
      httpParams = httpParams.set('first', params.first.toString());
    }
    if (params.rows) {
      httpParams = httpParams.set('rows', params.rows.toString());
    }
    if (params.filters) {
      Object.entries(params.filters).forEach(([field, meta]) => {
        if (Array.isArray(meta)) {
          httpParams = httpParams.set(field, JSON.stringify(meta.map((m) => m.value).filter(notEmpty)));
        } else if (meta?.value != null) {
          httpParams = httpParams.set(field, String(meta.value));
        }
      });
    }

    return httpParams;
  }
}
