import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import type { Model, Types } from 'mongoose';

import type { UserRole } from '@kinowki/shared';
import type { UserDocument } from '../user/user.schema';
import { toUserDto, UserService } from '../user/user.service';
import { Session } from './session.schema';

const day = 24 * 60 * 60 * 1000;

function limits(role: UserRole) {
  return role === 'admin' ? { idle: 7 * day, absolute: 30 * day } : { idle: 30 * day, absolute: 180 * day };
}

function hash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class SessionService {
  constructor(
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    private readonly users: UserService
  ) {}

  async create(user: UserDocument) {
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const { idle, absolute } = limits(user.role);
    const expiresAt = new Date(now.getTime() + idle);
    await this.users.withActiveAccount(user._id, () =>
      this.sessions.create({
        user: user._id,
        tokenHash: hash(token),
        sessionVersion: user.sessionVersion ?? 0,
        createdAt: now,
        lastActivityAt: now,
        expiresAt,
        absoluteExpiresAt: new Date(now.getTime() + absolute),
      })
    );
    return { token, expiresAt };
  }

  async authenticate(token: string) {
    const now = new Date();
    // TTL cleanup is asynchronous. Expired records must already be unusable.
    const session = await this.sessions
      .findOne({
        tokenHash: hash(token),
        expiresAt: { $gt: now },
        absoluteExpiresAt: { $gt: now },
      })
      .lean()
      .exec();
    if (!session) return null;

    const account = await this.users.findForSession(session.user);
    if (!account || (account.sessionVersion ?? 0) !== session.sessionVersion) {
      await this.sessions.deleteOne({ _id: session._id });
      return null;
    }

    const user = toUserDto(account);
    const { idle, absolute } = limits(user.role);
    const deadline = Math.min(session.absoluteExpiresAt.getTime(), session.createdAt.getTime() + absolute);
    const lastActivity = session.lastActivityAt.getTime();
    // A promotion must not grant an administrator the longer lifetime of an existing user session.
    if (now.getTime() >= Math.min(lastActivity + idle, deadline)) {
      await this.sessions.deleteOne({ _id: session._id });
      return null;
    }

    if (now.getTime() - lastActivity < day && deadline === session.absoluteExpiresAt.getTime()) {
      return { user };
    }

    const expiresAt = new Date(Math.min(now.getTime() + idle, deadline));
    // Only the first of several concurrent requests renews the cookie.
    const result = await this.sessions.updateOne(
      { _id: session._id, lastActivityAt: session.lastActivityAt },
      { $set: { lastActivityAt: now, expiresAt, absoluteExpiresAt: new Date(deadline) } },
      { runValidators: true }
    );
    return { user, renewedUntil: result.modifiedCount ? expiresAt : undefined };
  }

  async revoke(token: string) {
    await this.sessions.deleteOne({ tokenHash: hash(token) });
  }

  async revokeOlderVersions(user: Types.ObjectId, sessionVersion: number) {
    await this.sessions.deleteMany({ user, sessionVersion: { $lt: sessionVersion } });
  }
}
