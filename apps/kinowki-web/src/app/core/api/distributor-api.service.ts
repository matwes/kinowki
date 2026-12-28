import { Service } from '@angular/core';

import type {
  DistributorActivityCounts,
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
  PageResponseDto<DistributorDto> & { counts: DistributorActivityCounts }
> {
  protected readonly url = apiUrl('distributor');
}
