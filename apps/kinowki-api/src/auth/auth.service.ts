import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { EnvironmentService } from '../config/environment.service';
import { hashResetToken } from '../user/reset-token';
import { toUserDto, UserService } from '../user/user.service';
import { MailService } from './mail.service';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly environment: EnvironmentService,
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly sessions: SessionService,
    private readonly mailService: MailService
  ) {}

  async register(email: string, password: string, name: string) {
    if (typeof email !== 'string' || typeof name !== 'string' || !email.trim() || !name.trim()) {
      throw new BadRequestException('Name and email are required');
    }
    const user = await this.userService.register({ email, password, name });
    try {
      await this.sendActivation(user._id, user.email);
    } catch {
      this.logger.error('Registration email delivery failed');
      throw new ServiceUnavailableException();
    }

    return { message: 'Activation email sent' };
  }

  async resendActivation(email: string) {
    const user = await this.userService.findPendingRegistration(email);
    if (user) {
      // Do not expose registration status through the mail provider's latency or response.
      void this.sendActivation(user._id.toString(), user.email).catch(() => {
        this.logger.error('Activation email delivery failed');
      });
    }
    return { message: 'Activation request accepted' };
  }

  private async sendActivation(id: string, email: string) {
    const token = this.jwtService.sign({ sub: id, email });
    const link = `${this.environment.config.FRONTEND_URL}/activate?token=${token}`;
    await this.mailService.sendActivationEmail(email, link);
  }

  async login(email: string, pass: string) {
    if (typeof email !== 'string' || typeof pass !== 'string') {
      throw new UnauthorizedException('Invalid credentials');
    }
    const user = await this.userService.findForLogin(email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(pass, user.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account not activated. Please check your email.');
    }

    return { user: toUserDto(user), session: await this.sessions.create(user) };
  }

  async activate(token: string) {
    let payload: { sub: string; email: string };
    try {
      payload = this.jwtService.verify<{ sub: string; email: string }>(token);
    } catch {
      throw new BadRequestException('Invalid or expired activation link');
    }
    if (
      typeof payload.sub !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(payload.sub) ||
      typeof payload.email !== 'string' ||
      !(await this.userService.activateRegistration(payload.sub, payload.email))
    ) {
      throw new BadRequestException('Invalid or expired activation link');
    }
    return { message: 'Account activated successfully' };
  }

  async requestPasswordReset(email: string) {
    if (typeof email !== 'string') throw new BadRequestException('Email is required');
    const user = await this.userService.findByEmail(email);
    if (user) {
      try {
        const token = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = hashResetToken(token);
        user.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 15);
        await user.save();

        const resetUrl = `${this.environment.config.FRONTEND_URL}/reset-password?token=${token}`;
        await this.mailService.sendResetPassword(user.email, resetUrl);
      } catch {
        this.logger.error('Password reset delivery failed');
      }
    }

    return { message: 'Jeśli istnieje konto z tym emailem, wysłano link resetujący' };
  }

  async resetPassword(token: string, newPassword: string) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      throw new BadRequestException('Invalid password reset request');
    }
    const user = await this.userService.resetPassword(token, newPassword);
    if (!user) {
      throw new BadRequestException('Token is invalid or expired');
    }

    // The version check already rejects old sessions even if cleanup has to wait for TTL.
    await this.sessions.revokeOlderVersions(user._id, user.sessionVersion).catch(() => {
      this.logger.error('Failed to remove revoked sessions');
    });

    return { message: 'Hasło zostało zresetowane. Możesz się zalogować.' };
  }
}
