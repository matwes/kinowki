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
    return this.resend.emails.send({
      from: this.from,
      to: email,
      subject: 'Aktywacja konta Kinówki',
      html: `<p>Kliknij <a href="${link}">tutaj</a> aby aktywować konto.</p>`,
    });
  }

  sendResetPassword(email: string, link: string) {
    return this.resend.emails.send({
      from: this.from,
      to: email,
      subject: 'Resetowanie hasła konta Kinówki',
      html: `<p>Kliknij <a href="${link}">tutaj</a> aby ustawić nowe hasło. Link jest ważny 15 minut.</p>`,
    });
  }
}
