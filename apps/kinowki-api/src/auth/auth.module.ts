import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { EnvironmentService } from '../config/environment.service';
import { UserModule } from '../user/user.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { RateLimit, RateLimitSchema } from './rate-limit.schema';
import { RateLimitService } from './rate-limit.service';
import { SessionBrowser } from './session-browser';
import { SessionGuard } from './session.guard';
import { SessionService } from './session.service';

@Module({
  imports: [
    UserModule,
    MongooseModule.forFeature([{ name: RateLimit.name, schema: RateLimitSchema }]),
    JwtModule.registerAsync({
      inject: [EnvironmentService],
      useFactory: ({ config }: EnvironmentService) => ({
        secret: config.JWT_ACTIVATION_SECRET,
        signOptions: { expiresIn: '1d' },
      }),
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
  exports: [MailService, RateLimitService],
})
export class AuthModule {}
