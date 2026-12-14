import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { toUserDto, UserService } from '../user/user.service';
import { MailService } from './mail.service';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly sessions: SessionService,
    private readonly mailService: MailService
  ) {}

  async register(email: string, password: string, name: string) {
    if (typeof email !== 'string' || typeof name !== 'string' || !email.trim() || !name.trim()) {
      throw new BadRequestException('Name and email are required');
    }
    const existing = await this.userService.findByEmail(email);
    if (existing) {
      throw new ConflictException(`User with e-mail ${email} already exists`);
    }

    const user = await this.userService.create({
      email,
      password,
      name,
      role: 'user',
      isActive: false,
    });

    const token = this.jwtService.sign({ sub: user._id, email: user.email });

    const activationLink = `${process.env.FRONTEND_URL}/activate?token=${token}`;
    await this.mailService.sendActivationEmail(user.email, activationLink);

    return { message: 'Activation email sent' };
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
    try {
      const payload = this.jwtService.verify<{ sub: string; email: string }>(token);
      await this.userService.update(payload.sub, { isActive: true });
      return { message: 'Account activated successfully' };
    } catch {
      throw new BadRequestException('Invalid or expired activation link');
    }
  }

  async requestPasswordReset(email: string) {
    if (typeof email !== 'string') throw new BadRequestException('Email is required');
    const user = await this.userService.findByEmail(email);
    if (user) {
      try {
        const token = crypto.randomBytes(32).toString('hex');
        user.resetPasswordToken = token;
        user.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 15);
        await user.save();

        const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
        await this.mailService.sendResetPassword(user.email, resetUrl);
      } catch (err) {
        this.logger.error(`Error while requesting resetting user password`, err);
        throw new BadRequestException('Error while requesting resetting user password');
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
    await this.sessions.revokeOlderVersions(user._id, user.sessionVersion).catch((err) => {
      this.logger.error('Failed to remove revoked sessions', err);
    });

    return { message: 'Hasło zostało zresetowane. Możesz się zalogować.' };
  }
}
