import { createHash } from 'node:crypto';

import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import type { Request, Response } from 'express';
import { Types, type Model } from 'mongoose';

import { EnvironmentService } from '../config/environment.service';
import { clientIp } from './client-ip';
import { RateLimit } from './rate-limit.schema';

type RateLimitResponse = Pick<Response, 'setHeader'>;

const minute = 60_000;
const limits = {
  loginEmail: { max: 5, window: 15 * minute },
  loginIp: { max: 20, window: 15 * minute },
  contact: { max: 5, window: 60 * minute },
  register: { max: 5, window: 60 * minute },
  activationIp: { max: 10, window: 60 * minute },
  activationEmail: { max: 3, window: 60 * minute },
  requestReset: { max: 3, window: 60 * minute },
  reset: { max: 5, window: 15 * minute },
} as const;

export const IpLimit = Reflector.createDecorator<'contact' | 'register' | 'activationIp' | 'reset'>();

@Injectable()
export class RateLimitService {
  constructor(@InjectModel(RateLimit.name) private readonly counters: Model<RateLimit>) {}

  async reserve(scope: keyof typeof limits, identity: string, res: RateLimitResponse) {
    const { max, window } = limits[scope];
    const _id = scope + ':' + createHash('sha256').update(identity.trim().toLowerCase()).digest('hex');
    // Each ObjectId is a unique reservation with a creation timestamp in seconds.
    const id = new Types.ObjectId();
    const now = id.getTimestamp().getTime();
    const cutoff = Types.ObjectId.createFromTime((now - window) / 1000 + 1);
    const expiresAt = new Date(now + window);

    // TTL deletion is asynchronous. Remove expired attempts before checking admission.
    await this.counters.updateOne(
      { _id },
      { $pull: { attempts: { $lt: cutoff } }, $max: { expiresAt } },
      { upsert: true, runValidators: true }
    );
    // The capacity check and reservation are one atomic operation, including concurrent logins.
    const result = await this.counters.updateOne(
      { _id, ['attempts.' + (max - 1)]: { $exists: false } },
      { $push: { attempts: id } },
      { runValidators: true }
    );
    if (!result.modifiedCount) {
      const current = await this.counters.findById(_id).lean().exec();
      const oldest = Math.min(...(current?.attempts ?? []).map((attempt) => attempt.getTimestamp().getTime()));
      const delay = Number.isFinite(oldest) ? Math.ceil((oldest + window - Date.now()) / 1000) : 1;
      res.setHeader('Retry-After', Math.max(1, delay));
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    return () => this.counters.updateOne({ _id }, { $pull: { attempts: id } }, { runValidators: true }).exec();
  }

  async login<T>(ip: string, email: string, res: RateLimitResponse, authenticate: () => Promise<T>): Promise<T> {
    const releaseIp = await this.reserve('loginIp', ip, res);
    let releaseEmail: (() => Promise<unknown>) | undefined;
    let failed = false;
    try {
      releaseEmail = await this.reserve('loginEmail', email, res);
      return await authenticate();
    } catch (error) {
      failed = error instanceof UnauthorizedException;
      throw error;
    } finally {
      // Only invalid credentials count. Never remove another request's reservation.
      if (!failed) await Promise.all([releaseIp(), releaseEmail?.()]);
    }
  }
}

@Injectable()
export class IpLimitGuard implements CanActivate {
  constructor(
    private readonly environment: EnvironmentService,
    private readonly reflector: Reflector,
    private readonly limits: RateLimitService
  ) {}

  async canActivate(context: ExecutionContext) {
    const scope = this.reflector.get(IpLimit, context.getHandler());
    const http = context.switchToHttp();
    await this.limits.reserve(
      scope,
      clientIp(http.getRequest<Request>(), this.environment.config.trustRailwayIp),
      http.getResponse<Response>()
    );
    return true;
  }
}
