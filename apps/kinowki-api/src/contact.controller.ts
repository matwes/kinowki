import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  ServiceUnavailableException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { contactImageLimit } from '@kinowki/shared';

import { MailService } from './auth/mail.service';
import { IpLimit, IpLimitGuard } from './auth/rate-limit.service';
import { parseRequest } from './validation/request-validation';
import { contactBody } from './validation/schemas';

interface ContactImage {
  buffer: Buffer;
  mimetype: string;
}

function attachment({ buffer, mimetype }: ContactImage) {
  const png = mimetype === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const jpeg = mimetype === 'image/jpeg' && buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
  if (!png && !jpeg) throw new BadRequestException('Invalid image');
  return { content: buffer.toString('base64'), contentType: mimetype, filename: png ? 'zdjecie.png' : 'zdjecie.jpg' };
}

@Controller('contact')
export class ContactController {
  constructor(private readonly mail: MailService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(IpLimitGuard)
  @IpLimit('contact')
  @UseInterceptors(
    FileInterceptor('image', {
      // Multer stops when the byte limit is reached, including an exact match.
      limits: { fileSize: contactImageLimit + 1, files: 1, fields: 5, fieldSize: 10_000, fieldNameSize: 32 },
    })
  )
  async send(@Body() body: unknown, @UploadedFile() image?: ContactImage) {
    // Multipart fields are populated after the global request validation interceptor.
    const data = parseRequest(contactBody, body, 'body');
    if (data.website) return;
    const photo = image && attachment(image);
    try {
      await this.mail.sendContact(data, photo);
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
