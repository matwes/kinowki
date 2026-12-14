import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { NestFactory } from '@nestjs/core';
import { Connection } from 'mongoose';

import { AppModule } from './app.module';
import { SessionBrowser } from './auth/session-browser';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('query parser', 'simple');
  const proxies = process.env.TRUSTED_PROXY_CIDRS?.split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (proxies?.length) app.set('trust proxy', proxies);
  const connection = app.get<Connection>(getConnectionToken());

  for (const [name, model] of Object.entries(connection.models)) {
    await model.syncIndexes();
    console.log(`Indexes synced for model: ${name}`);
  }

  app.enableCors({
    origin: app.get(SessionBrowser).origins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
    exposedHeaders: ['Retry-After'],
  });

  const port = process.env.PORT || 3000;

  await app.listen(port);
  Logger.log(`🚀 Application is running on ${process.env.RAILWAY_PUBLIC_DOMAIN}`);
}

bootstrap();
