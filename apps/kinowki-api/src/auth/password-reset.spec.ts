import { ok } from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { model } from 'mongoose';

import { testUserService } from '../../test/user-service';
import { EnvironmentService } from '../config/environment.service';
import { User, UserSchema } from '../user/user.schema';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { SessionService } from './session.service';

describe('Password reset', () => {
  afterEach(() => jest.restoreAllMocks());

  it('stores and looks up only a digest of the token sent by email', async () => {
    const users = model(User.name, UserSchema);
    const service = testUserService(users);
    const email = 'collector@example.test';
    const user = new users({ email });
    jest.spyOn(service, 'findByEmail').mockResolvedValue(user);
    jest.spyOn(user, 'save').mockResolvedValue(user);
    const sendResetPassword = jest.fn();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: EnvironmentService, useValue: { config: { FRONTEND_URL: 'https://kinowki.example' } } },
        { provide: UserService, useValue: service },
        { provide: JwtService, useValue: {} },
        { provide: SessionService, useValue: {} },
        { provide: MailService, useValue: { sendResetPassword } },
      ],
    }).compile();
    const before = Date.now();
    await moduleRef.get(AuthService).requestPasswordReset(email);
    const token = new URL(sendResetPassword.mock.calls[0][1], 'https://example.test').searchParams.get('token');
    ok(token);
    ok(user.resetPasswordExpires);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    const digest = 'sha256:' + createHash('sha256').update(token).digest('hex');
    expect(user.resetPasswordToken).toBe(digest);
    expect(user.resetPasswordExpires.getTime()).toBeGreaterThanOrEqual(before + 900000);
    expect(user.resetPasswordExpires.getTime()).toBeLessThanOrEqual(Date.now() + 900000);
    jest.spyOn(users.collection, 'findOne').mockResolvedValue({ _id: user._id });
    const update = jest.spyOn(users.collection, 'findOneAndUpdate').mockResolvedValue(null);
    await service.resetPassword(token, 'synthetic-password-5');
    expect(update).toHaveBeenCalledWith(
      { resetPasswordToken: digest, resetPasswordExpires: { $gt: expect.any(Date) } },
      expect.objectContaining({
        $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
        $inc: { sessionVersion: 1 },
      }),
      expect.anything()
    );
  });
});
