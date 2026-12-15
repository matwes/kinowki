import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';

import { EnvironmentService } from '../config/environment.service';

@Injectable()
export class MailService {
  private readonly resend: Resend;
  private readonly from: string;

  constructor({ config }: EnvironmentService) {
    this.from = config.RESEND_FROM;
    this.resend = new Resend(config.RESEND_API_KEY);
  }

  sendActivationEmail(email: string, link: string) {
    return this.send(
      email,
      'Aktywacja konta Kinówki',
      `<p>Kliknij <a href="${link}">tutaj</a> aby aktywować konto. Link jest ważny 24 godziny.</p>`
    );
  }

  sendResetPassword(email: string, link: string) {
    return this.send(
      email,
      'Resetowanie hasła konta Kinówki',
      `<p>Kliknij <a href="${link}">tutaj</a> aby ustawić nowe hasło. Link jest ważny 15 minut.</p>`
    );
  }

  private async send(to: string, subject: string, html: string) {
    const { error } = await this.resend.emails.send({ from: this.from, to, subject, html });
    if (error) throw new Error('Email delivery failed');
  }
}
