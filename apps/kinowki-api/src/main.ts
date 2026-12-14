import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import { SessionBrowser } from './auth/session-browser';
import { EnvironmentService } from './config/environment.service';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('query parser', 'simple');
  const { config } = app.get(EnvironmentService);

  app.enableCors({
    origin: app.get(SessionBrowser).origins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
    exposedHeaders: ['Retry-After'],
  });

  await app.listen(config.PORT);
  Logger.log('API listening on ' + (config.RAILWAY_PUBLIC_DOMAIN ?? config.PORT));
}

bootstrap();
