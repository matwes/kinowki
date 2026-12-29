import type { Model } from 'mongoose';
import { Session, SessionSchema } from '../src/auth/session.schema';
import { CatalogWrites } from '../src/catalog-write/catalog-writes';
import { Flyer, FlyerSchema } from '../src/flyer/flyer.schema';
import type { User } from '../src/user/user.schema';
import { UserService } from '../src/user/user.service';
import { UserFlyer, UserFlyerSchema } from '../src/user-flyer/user-flyer.schema';

export function testUserService(users: Model<User>) {
  const db = users.db;
  return new UserService(
    users,
    db.model(Session.name, SessionSchema),
    db.model(UserFlyer.name, UserFlyerSchema),
    db.model(Flyer.name, FlyerSchema),
    new CatalogWrites(db)
  );
}
