import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';

import { AuthModule } from './auth/auth.module';
import { EnvironmentModule } from './config/environment.module';
import { EnvironmentService } from './config/environment.service';
import { ContactController } from './contact.controller';
import { DistributorModule } from './distributor/distributor.module';
import { FilmGroupModule } from './film-group/film-group.module';
import { FilmModule } from './film/film.module';
import { FlyerModule } from './flyer/flyer.module';
import { ApiHttpModule } from './http/api-http.module';
import { MigrationRunner } from './migrations/migration-runner.service';
import { ReleaseModule } from './release/release.module';
import { TagModule } from './tag/tag.module';
import { UnmarkedFlyersModule } from './unmarked-flyers/unmarked-flyers.module';
import { UserFlyerModule } from './user-flyer/user-flyer.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    EnvironmentModule,
    ApiHttpModule,
    MongooseModule.forRootAsync({
      inject: [EnvironmentService],
      useFactory: ({ config }: EnvironmentService) => ({ uri: config.MONGO_URL, dbName: 'kinowki', autoIndex: false }),
    }),
    ScheduleModule.forRoot(),
    AuthModule,
    DistributorModule,
    FilmGroupModule,
    FilmModule,
    FlyerModule,
    ReleaseModule,
    TagModule,
    UnmarkedFlyersModule,
    UserFlyerModule,
    UserModule,
  ],
  controllers: [ContactController],
  providers: [MigrationRunner],
})
export class AppModule {}
