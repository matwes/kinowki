import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';

import { RequestValidation } from '../validation/request-validation';
import { ApiExceptionFilter } from './api-exception.filter';

@Module({
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: RequestValidation },
  ],
})
export class ApiHttpModule {}
