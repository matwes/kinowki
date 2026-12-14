import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { Error as MongooseError, mongo } from 'mongoose';

import type { ApiErrorCode, ApiErrorDto } from '@kinowki/shared';

const codes: Partial<Record<number, ApiErrorCode>> = {
  400: 'INVALID_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'RATE_LIMITED',
};

export function apiError(error: unknown): ApiErrorDto {
  if (error instanceof HttpException) {
    const statusCode = error.getStatus();
    if (statusCode >= 400 && statusCode < 500) {
      // Preserve intentional business messages, never forward the entire exception response.
      return { statusCode, code: codes[statusCode] ?? 'REQUEST_FAILED', message: error.message };
    }
  }
  if (error instanceof mongo.MongoServerError && error.code === 11000) {
    return { statusCode: 409, code: 'DUPLICATE_KEY', message: 'Rekord o podanych danych już istnieje.' };
  }
  if (error instanceof MongooseError.ValidationError || error instanceof MongooseError.CastError) {
    return { statusCode: 400, code: 'INVALID_REQUEST', message: 'Nieprawidłowe dane.' };
  }
  if (
    error instanceof mongo.MongoNetworkError ||
    error instanceof mongo.MongoServerSelectionError ||
    error instanceof MongooseError.MongooseServerSelectionError ||
    (error instanceof HttpException && error.getStatus() === 503)
  ) {
    return { statusCode: 503, code: 'SERVICE_UNAVAILABLE', message: 'Usługa jest chwilowo niedostępna.' };
  }
  return { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Wewnętrzny błąd serwera.' };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const body = apiError(error);
    if (body.statusCode >= 500) {
      // Driver messages may contain query values, tokens or connection strings.
      const frames =
        error instanceof Error
          ? error.stack
              ?.split('\n')
              .filter((line) => /^ +at /.test(line))
              .slice(0, 8)
          : [];
      this.logger.error({ code: body.code, type: error instanceof Error ? error.name : 'Unknown', frames });
    }
    if (response.headersSent) return response.end();
    response.status(body.statusCode).json(body);
  }
}
