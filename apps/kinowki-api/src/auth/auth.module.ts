import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { RateLimit, RateLimitSchema } from './rate-limit.schema';
import { RateLimitService } from './rate-limit.service';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { SessionBrowser } from './session-browser';
import { SessionGuard } from './session.guard';
import { Session, SessionSchema } from './session.schema';
import { SessionService } from './session.service';

@Module({
  imports: [
    UserModule,
    MongooseModule.forFeature([
      { name: Session.name, schema: SessionSchema },
      { name: RateLimit.name, schema: RateLimitSchema },
    ]),
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_ACTIVATION_SECRET;
        if (!secret) throw new Error('JWT_ACTIVATION_SECRET is required for activation links');
        return { secret, signOptions: { expiresIn: '1d' } };
      },
    }),
  ],
  providers: [
    RateLimitService,
    AuthService,
    MailService,
    SessionBrowser,
    SessionService,
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  controllers: [AuthController],
})
export class AuthModule {}
