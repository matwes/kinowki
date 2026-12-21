import {
  BadRequestException,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { z } from 'zod';

import { objectId } from './schemas';

export const BodySchema = Reflector.createDecorator<z.ZodType>();
export const QuerySchema = Reflector.createDecorator<z.ZodType>();
const empty = z.strictObject({});
const params = z.record(z.string(), objectId);

export function parseRequest<T>(schema: z.ZodType<T>, input: unknown, source: string) {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException('Invalid request ' + source);
  return result.data;
}

// Validate the whole payload before Nest extracts individual @Body and @Query fields.
@Injectable()
export class RequestValidation implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<Request<Record<string, string>, unknown, unknown, unknown>>();
    const handler = context.getHandler();
    const body = this.reflector.get(BodySchema, handler);
    parseRequest(params, req.params, 'parameters');
    req.query = parseRequest(this.reflector.get(QuerySchema, handler) ?? empty, req.query, 'query');
    if (req.method === 'PUT' && req.params.id && req.body && typeof req.body === 'object' && '_id' in req.body) {
      if (req.body._id !== req.params.id) throw new BadRequestException('Conflicting document IDs');
      delete req.body._id;
    }
    req.body = parseRequest(body ?? empty, req.body === undefined ? {} : req.body, 'body');
    return next.handle();
  }
}
