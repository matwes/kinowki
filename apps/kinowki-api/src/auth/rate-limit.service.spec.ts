import { UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import { model, Types } from 'mongoose';

import { RateLimit, RateLimitSchema } from './rate-limit.schema';
import { RateLimitService } from './rate-limit.service';

describe('Authentication rate limits', () => {
  const counters = model(RateLimit.name, RateLimitSchema);
  const service = new RateLimitService(counters);
  const ip = '192.0.2.1';
  const email = 'collector@example.test';
  const res = { setHeader: jest.fn() } as unknown as Response;
  const updated = { acknowledged: true, modifiedCount: 1, matchedCount: 1, upsertedCount: 0, upsertedId: null };

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('releases only the successful request’s reservations', async () => {
    const write = jest.spyOn(counters.collection, 'updateOne').mockResolvedValue(updated);
    await service.login(ip, email, res, async () => true);
    for (const index of [1, 3]) {
      const [filter, push] = write.mock.calls[index];
      if (Array.isArray(push) || !push.$push) throw new Error('Expected an atomic $push');
      expect(write).toHaveBeenCalledWith(
        { _id: filter._id },
        { $pull: { attempts: push.$push.attempts } },
        expect.anything()
      );
    }
    expect(JSON.stringify(write.mock.calls)).not.toContain(email);
    expect(JSON.stringify(write.mock.calls)).not.toContain(ip);
  });

  it('retains failed attempts against both the account and the IP', async () => {
    const write = jest.spyOn(counters.collection, 'updateOne').mockResolvedValue(updated);
    await expect(
      service.login(ip, email, res, async () => {
        throw new UnauthorizedException();
      })
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(write).toHaveBeenCalledTimes(4);
    expect(write.mock.calls[1][0]).toMatchObject({ 'attempts.19': { $exists: false } });
    expect(write.mock.calls[3][0]).toMatchObject({ 'attempts.4': { $exists: false } });
  });

  it('blocks the account before authentication, reports a retry time and frees the IP reservation', async () => {
    const write = jest
      .spyOn(counters.collection, 'updateOne')
      .mockResolvedValueOnce(updated)
      .mockResolvedValueOnce(updated)
      .mockResolvedValueOnce(updated)
      .mockResolvedValueOnce({ ...updated, modifiedCount: 0, matchedCount: 0 })
      .mockResolvedValue(updated);
    jest.spyOn(counters.collection, 'findOne').mockResolvedValue({ attempts: [new Types.ObjectId()] });
    const authenticate = jest.fn();
    await expect(service.login(ip, email, res, authenticate)).rejects.toMatchObject({ status: 429 });
    expect(authenticate).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(Number));
    expect(write.mock.calls[4][1]).toHaveProperty('$pull');
  });
});
