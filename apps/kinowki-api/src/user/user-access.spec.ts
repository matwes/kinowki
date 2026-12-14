import { NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { model, Types } from 'mongoose';

import { AuthService } from '../auth/auth.service';
import { MailService } from '../auth/mail.service';
import { SessionService } from '../auth/session.service';
import { User, UserSchema } from './user.schema';
import { UserService } from './user.service';

describe('User responses', () => {
  const users = model(User.name, UserSchema);
  const service = new UserService(users);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('only requests public fields for an active profile', async () => {
    const id = new Types.ObjectId();
    const find = jest.spyOn(users.collection, 'findOne').mockResolvedValue(null);

    await expect(service.getPublicProfile(id.toString())).rejects.toBeInstanceOf(NotFoundException);
    expect(find).toHaveBeenCalledWith(
      { _id: id, isActive: true },
      expect.objectContaining({
        projection: { name: 1, email: 1, city: 1, haveTotal: 1, tradeTotal: 1, wantTotal: 1 },
      })
    );
  });

  it('returns a flat account without credentials or document internals on login', async () => {
    const account = {
      name: 'Collector',
      email: 'collector@example.test',
      city: 'Poznań',
      role: 'user',
      isActive: true,
      haveTotal: 2,
      tradeTotal: 1,
      wantTotal: 3,
    };
    const document = new users({
      ...account,
      password: await bcrypt.hash('test-password', 4),
      resetPasswordToken: 'private',
      resetPasswordExpires: new Date(),
    });
    jest.spyOn(service, 'findForLogin').mockResolvedValue(document);
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: service },
        { provide: JwtService, useValue: {} },
        { provide: SessionService, useValue: { create: () => ({ token: 'private', expiresAt: new Date() }) } },
        { provide: MailService, useValue: {} },
      ],
    }).compile();

    const result = await moduleRef.get(AuthService).login(account.email, 'test-password');
    expect(result.user).toStrictEqual({ ...account, _id: document._id.toString() });
  });
});
