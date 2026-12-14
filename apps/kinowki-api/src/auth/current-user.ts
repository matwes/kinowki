import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';

import type { UserDto } from '@kinowki/shared';

export interface SessionRequest extends Request {
  user: UserDto | null;
}

export function requireUser(context: ExecutionContext) {
  const { user } = context.switchToHttp().getRequest<SessionRequest>();
  if (!user) throw new UnauthorizedException('Not logged in');
  return user;
}

export const OptionalUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<SessionRequest>().user ?? null
);

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => requireUser(context));
