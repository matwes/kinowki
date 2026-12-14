import {
  ConflictException,
  HttpException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Error as MongooseError, mongo } from 'mongoose';

import { apiError } from './api-exception.filter';

describe('API errors', () => {
  it.each([
    [new mongo.MongoServerError({ code: 11000, message: 'secret' }), 409, 'DUPLICATE_KEY'],
    [new MongooseError.CastError('ObjectId', 'secret', 'id'), 400, 'INVALID_REQUEST'],
    [new MongooseError.ValidationError(), 400, 'INVALID_REQUEST'],
    [new mongo.MongoNetworkError('secret'), 503, 'SERVICE_UNAVAILABLE'],
    [new ServiceUnavailableException('secret'), 503, 'SERVICE_UNAVAILABLE'],
    [new InternalServerErrorException('secret'), 500, 'INTERNAL_ERROR'],
    [new Error('secret'), 500, 'INTERNAL_ERROR'],
    [{ status: 409, response: { message: 'secret' } }, 500, 'INTERNAL_ERROR'],
  ] as const)('maps exception %# without returning internal details', (error, statusCode, code) => {
    const result = apiError(error);
    expect(result).toMatchObject({ statusCode, code });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('retains the business conflict message and rate-limit status', () => {
    expect(apiError(new ConflictException('Konflikt'))).toEqual({
      statusCode: 409,
      code: 'CONFLICT',
      message: 'Konflikt',
    });
    expect(apiError(new HttpException('Too many requests', 429))).toMatchObject({
      statusCode: 429,
      code: 'RATE_LIMITED',
    });
  });
});
