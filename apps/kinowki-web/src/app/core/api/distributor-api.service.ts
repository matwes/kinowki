import { Service } from '@angular/core';

import type {
  ActivityCounts,
  PageResponseDto,
  CreateDistributorDto,
  DistributorDto,
  DistributorQueryDto,
} from '@kinowki/shared';
import { apiUrl } from './api-url';
import { NamedCatalogApi } from './named-catalog-api';

@Service()
export class DistributorApiService extends NamedCatalogApi<
  DistributorDto,
  CreateDistributorDto,
  DistributorQueryDto,
  PageResponseDto<DistributorDto> & { counts: ActivityCounts }
> {
  protected readonly url = apiUrl('distributor');
}
