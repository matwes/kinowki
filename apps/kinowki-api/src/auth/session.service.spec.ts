import { ok } from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { model, Types } from 'mongoose';

import { User, UserSchema } from '../user/user.schema';
import { testUserService } from '../../test/user-service';
import { Session, SessionSchema } from './session.schema';
import { SessionService } from './session.service';

const day = 86_400_000;

describe('Session lifetime', () => {
  const users = model(User.name, UserSchema);
  const sessions = model(Session.name, SessionSchema);
  const userService = testUserService(users);
  const service = new SessionService(sessions, userService);
  const now = Date.UTC(2026, 5, 1);
  const account = new users({ isActive: true, role: 'user', sessionVersion: 1 });
  const session = {
    _id: new Types.ObjectId(),
    user: account._id,
    createdAt: new Date(now - 5 * day),
    lastActivityAt: new Date(now - day),
    expiresAt: new Date(now + 29 * day),
    absoluteExpiresAt: new Date(now + 175 * day),
    sessionVersion: 1,
  };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'], now });
    jest.spyOn(userService, 'findForSession').mockResolvedValue(account);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it.each([
    ['user', 30, 180],
    ['admin', 7, 30],
  ] as const)('stores only a digest with the %s limits', async (role, idle, absolute) => {
    jest.spyOn(users.collection, 'findOne').mockResolvedValue({ _id: account._id });
    const insert = jest.spyOn(sessions.collection, 'insertOne').mockResolvedValue({
      acknowledged: true,
      insertedId: session._id,
    });
    const result = await service.create(new users({ role }));
    const saved = insert.mock.calls[0][0];
    expect(saved.tokenHash).toBe(createHash('sha256').update(result.token).digest('hex'));
    expect(JSON.stringify(saved)).not.toContain(result.token);
    expect(saved.expiresAt).toEqual(new Date(now + idle * day));
    expect(saved.absoluteExpiresAt).toEqual(new Date(now + absolute * day));
    expect(result.expiresAt).toEqual(saved.expiresAt);
  });

  it('rejects expired sessions even before TTL cleanup', async () => {
    const find = jest.spyOn(sessions.collection, 'findOne').mockResolvedValue(null);
    await expect(service.authenticate('token')).resolves.toBeNull();
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: { $gt: new Date(now) }, absoluteExpiresAt: { $gt: new Date(now) } }),
      expect.anything()
    );
  });

  it('does not renew again before 24 hours', async () => {
    jest
      .spyOn(sessions.collection, 'findOne')
      .mockResolvedValue({ ...session, lastActivityAt: new Date(now - day + 1) });
    const result = await service.authenticate('token');
    ok(result);
    expect(result.user._id).toBe(account._id.toString());
    expect(result.renewedUntil).toBeUndefined();
  });

  it.each([1, 0])('caps renewal at the deadline and only refreshes the winning request (%i)', async (modifiedCount) => {
    const deadline = new Date(now + day);
    jest.spyOn(sessions.collection, 'findOne').mockResolvedValue({
      ...session,
      createdAt: new Date(now - 179 * day),
      expiresAt: deadline,
      absoluteExpiresAt: deadline,
    });
    const update = jest.spyOn(sessions.collection, 'updateOne').mockResolvedValue({
      acknowledged: true,
      matchedCount: modifiedCount,
      modifiedCount,
      upsertedCount: 0,
      upsertedId: null,
    });
    const result = await service.authenticate('token');
    ok(result);
    expect(update).toHaveBeenCalledWith(
      { _id: session._id, lastActivityAt: session.lastActivityAt },
      { $set: { expiresAt: deadline, lastActivityAt: new Date(now), absoluteExpiresAt: deadline } },
      expect.anything()
    );
    expect(result.renewedUntil).toEqual(modifiedCount ? deadline : undefined);
  });

  it.each([null, new users({ sessionVersion: 2 })])('rejects missing, disabled or revoked accounts', async (user) => {
    jest.spyOn(sessions.collection, 'findOne').mockResolvedValue(session);
    jest.spyOn(userService, 'findForSession').mockResolvedValue(user);
    jest.spyOn(sessions.collection, 'deleteOne').mockResolvedValue({ acknowledged: true, deletedCount: 1 });
    await expect(service.authenticate('token')).resolves.toBeNull();
  });
});
