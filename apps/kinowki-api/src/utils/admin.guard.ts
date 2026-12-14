import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';

import { requireUser } from '../auth/current-user';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    return requireUser(context).role === 'admin';
  }
}
