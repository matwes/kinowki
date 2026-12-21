import { Injectable } from '@nestjs/common';
import { type Attachment, type CreateEmailOptions, Resend } from 'resend';

import type { ContactDto } from '@kinowki/shared';

import { EnvironmentService } from '../config/environment.service';

@Injectable()
export class MailService {
  private readonly resend: Resend;
  private readonly from: string;
  private readonly contactEmail: string;

  constructor({ config }: EnvironmentService) {
    this.from = config.RESEND_FROM;
    this.contactEmail = config.CONTACT_EMAIL;
    this.resend = new Resend(config.RESEND_API_KEY);
  }

  sendActivationEmail(email: string, link: string) {
    return this.send({
      from: this.from,
      to: email,
      subject: 'Aktywacja konta Kinówki',
      html: `<p>Kliknij <a href="${link}">tutaj</a> aby aktywować konto. Link jest ważny 24 godziny.</p>`,
    });
  }

  sendResetPassword(email: string, link: string) {
    return this.send({
      from: this.from,
      to: email,
      subject: 'Resetowanie hasła konta Kinówki',
      html: `<p>Kliknij <a href="${link}">tutaj</a> aby ustawić nowe hasło. Link jest ważny 15 minut.</p>`,
    });
  }

  sendContact({ topic, email, message, url }: ContactDto, image?: Attachment) {
    return this.send({
      from: this.from,
      to: this.contactEmail,
      replyTo: email,
      subject: '[Kinówki] ' + topic,
      text: ['Adres do odpowiedzi: ' + email, url, message].filter(Boolean).join('\n\n'),
      attachments: image ? [image] : undefined,
    });
  }

  private async send(options: CreateEmailOptions) {
    const { error } = await this.resend.emails.send(options);
    if (error) throw new Error('Email delivery failed');
  }
}
