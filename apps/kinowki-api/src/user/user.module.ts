import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { CatalogWriteModule } from '../catalog-write/catalog-write.module';
import { Session, SessionSchema } from '../auth/session.schema';
import { User, UserSchema } from './user.schema';
import { UserService } from './user.service';
import { UserController } from './user.controller';

@Module({
  imports: [
    CatalogWriteModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Session.name, schema: SessionSchema },
    ]),
  ],
  exports: [UserService, MongooseModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
