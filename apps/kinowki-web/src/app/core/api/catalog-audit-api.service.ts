import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';

import type { CatalogAuditQueryDto, CatalogIssueDto, PageResponseDto } from '@kinowki/shared';
import { apiUrl } from './api-url';
import { allPages, queryParams } from './pagination';

@Service()
export class CatalogAuditApiService {
  private readonly http = inject(HttpClient);

  getPage(query: CatalogAuditQueryDto) {
    return this.http.get<PageResponseDto<CatalogIssueDto>>(apiUrl('catalog-audit'), { params: queryParams(query) });
  }

  scans(year: number) {
    return allPages((page) => this.getPage({ ...page, check: 'mini', year }));
  }
}
