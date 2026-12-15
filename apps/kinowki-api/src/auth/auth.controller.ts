import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { z } from 'zod';

import type { UserDto } from '@kinowki/shared';

import { EnvironmentService } from '../config/environment.service';
import { BodySchema } from '../validation/request-validation';
import { authBodies } from '../validation/schemas';
import { AuthService } from './auth.service';
import { clientIp } from './client-ip';
import { CurrentUser } from './current-user';
import { IpLimit, IpLimitGuard, RateLimitService } from './rate-limit.service';
import { SessionBrowser } from './session-browser';
import { SkipSession } from './session.guard';
import { SessionService } from './session.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly environment: EnvironmentService,
    private readonly limits: RateLimitService,
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
    private readonly browser: SessionBrowser
  ) {}

  @Post('register')
  @UseGuards(IpLimitGuard)
  @IpLimit('register')
  @BodySchema(authBodies.register)
  register(@Body() body: z.infer<typeof authBodies.register>) {
    return this.authService.register(body.email, body.password, body.name);
  }

  @Post('login')
  @BodySchema(authBodies.login)
  @SkipSession(true)
  async login(
    @Body() body: z.infer<typeof authBodies.login>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { user, session } = await this.limits.login(
      clientIp(req, this.environment.config.trustRailwayIp),
      body.email,
      res,
      () => this.authService.login(body.email, body.password)
    );
    const previous = this.browser.read(req);
    if (previous) await this.sessions.revoke(previous);
    this.browser.write(res, session.token, session.expiresAt);
    return { user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @SkipSession(true)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = this.browser.read(req);
    if (token) await this.sessions.revoke(token);
    this.browser.clear(res);
  }

  @Post('resend-activation')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(IpLimitGuard)
  @IpLimit('activationIp')
  @BodySchema(authBodies.resendActivation)
  async resendActivation(@Body('email') email: string, @Res({ passthrough: true }) res: Response) {
    await this.limits.reserve('activationEmail', email, res);
    return this.authService.resendActivation(email);
  }

  @Post('activate')
  @BodySchema(authBodies.activate)
  activate(@Body('token') token: string) {
    return this.authService.activate(token);
  }

  @Get('check')
  check(@CurrentUser() user: UserDto) {
    return user;
  }

  @Post('request-password-reset')
  @BodySchema(authBodies.requestReset)
  async requestPasswordReset(@Body('email') email: string, @Res({ passthrough: true }) res: Response) {
    await this.limits.reserve('requestReset', email, res);
    return this.authService.requestPasswordReset(email);
  }

  @Post('reset-password')
  @UseGuards(IpLimitGuard)
  @IpLimit('reset')
  @BodySchema(authBodies.reset)
  resetPassword(@Body('token') token: string, @Body('newPassword') newPassword: string) {
    return this.authService.resetPassword(token, newPassword);
  }
}
