import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';

import type { UserDto } from '@kinowki/shared';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user';
import { SessionBrowser } from './session-browser';
import { SkipSession } from './session.guard';
import { SessionService } from './session.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
    private readonly browser: SessionBrowser
  ) {}

  @Post('register')
  register(@Body() body: { email: string; password: string; name: string }) {
    return this.authService.register(body.email, body.password, body.name);
  }

  @Post('login')
  @SkipSession(true)
  async login(
    @Body() body: { email: string; password: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const { user, session } = await this.authService.login(body.email, body.password);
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

  @Post('activate')
  activate(@Body('token') token: string) {
    return this.authService.activate(token);
  }

  @Get('check')
  check(@CurrentUser() user: UserDto) {
    return user;
  }

  @Post('request-password-reset')
  requestPasswordReset(@Body('email') email: string) {
    return this.authService.requestPasswordReset(email);
  }

  @Post('reset-password')
  resetPassword(@Body('token') token: string, @Body('newPassword') newPassword: string) {
    return this.authService.resetPassword(token, newPassword);
  }
}
