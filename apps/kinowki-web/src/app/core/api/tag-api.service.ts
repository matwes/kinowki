import { Service } from '@angular/core';

import type { CreateTagDto, TagDto } from '@kinowki/shared';
import { apiUrl } from './api-url';
import { NamedCatalogApi } from './named-catalog-api';

@Service()
export class TagApiService extends NamedCatalogApi<TagDto, CreateTagDto> {
  protected readonly url = apiUrl('tag');
}
