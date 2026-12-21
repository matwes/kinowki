import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import type { CatalogIssueDto, PageResponseDto } from '@kinowki/shared';
import { AdminGuard } from '../utils/admin.guard';
import { QuerySchema } from '../validation/request-validation';
import { catalogAuditQuery } from '../validation/schemas';
import { CatalogAuditService } from './catalog-audit.service';

@Controller('catalog-audit')
@UseGuards(AdminGuard)
export class CatalogAuditController {
  constructor(private readonly audit: CatalogAuditService) {}

  @Get()
  @QuerySchema(catalogAuditQuery)
  async getPage(@Query() query: z.infer<typeof catalogAuditQuery>): Promise<PageResponseDto<CatalogIssueDto>> {
    return { message: 'Catalog check results', ...(await this.audit.getPage(query)) };
  }
}
