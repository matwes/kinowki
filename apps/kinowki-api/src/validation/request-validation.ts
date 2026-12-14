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

export const CrudBodies = Reflector.createDecorator<{ create: z.ZodType; update: z.ZodType }>();
export const BodySchema = Reflector.createDecorator<z.ZodType>();
export const QuerySchema = Reflector.createDecorator<z.ZodType>();
const empty = z.strictObject({});
const params = z.record(z.string(), objectId);

function parse(schema: z.ZodType, input: unknown, source: string) {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException('Invalid request ' + source);
  return result.data;
}

// Validate the whole payload before Nest extracts individual @Body and @Query fields.
// Generic CRUD methods inherit the schemas of the concrete controller.
@Injectable()
export class RequestValidation implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest<Request<Record<string, string>, unknown, unknown, unknown>>();
    const handler = context.getHandler();
    const crud = this.reflector.get(CrudBodies, context.getClass());
    const body =
      this.reflector.get(BodySchema, handler) ??
      (req.method === 'POST' ? crud?.create : req.method === 'PUT' ? crud?.update : undefined);
    parse(params, req.params, 'parameters');
    req.query = parse(this.reflector.get(QuerySchema, handler) ?? empty, req.query, 'query');
    if (req.method === 'PUT' && req.params.id && req.body && typeof req.body === 'object' && '_id' in req.body) {
      if (req.body._id !== req.params.id) throw new BadRequestException('Conflicting document IDs');
      delete req.body._id;
    }
    req.body = parse(body ?? empty, req.body === undefined ? {} : req.body, 'body');
    return next.handle();
  }
}
