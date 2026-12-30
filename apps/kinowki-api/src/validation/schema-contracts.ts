import type { z } from 'zod';
import type * as Dto from '@kinowki/shared';
import type * as schemas from './schemas';

// Compare the parsed request (after transforms and defaults), including optional
// keys in nested arrays. These assertions run during type checking only.
type Shape<T> = { [K in keyof T]: Shape<T[K]> };
type Check<T extends true> = T;
type Matches<S extends z.ZodType, T> = z.util.AssertEqual<Shape<z.output<S>>, Shape<T>>;
type Bodies<S> = { [K in keyof S]: S[K] extends z.ZodType ? z.output<S[K]> : never };

export type RequestContracts = [
  Check<z.util.AssertEqual<Shape<Bodies<typeof schemas.authBodies>>, Shape<Dto.AuthRequests>>>,
  Check<Matches<typeof schemas.contactBody, Dto.ContactDto>>,
  Check<Matches<typeof schemas.profileBody, Dto.UpdateProfileDto>>,
  Check<Matches<typeof schemas.userBodies.create, Dto.CreateUserDto>>,
  Check<Matches<typeof schemas.userBodies.update, Dto.UpdateUserDto>>,
  Check<Matches<typeof schemas.namedBodies.create, Dto.CreateTagDto>>,
  Check<Matches<typeof schemas.namedBodies.update, Dto.UpdateTagDto>>,
  Check<Matches<typeof schemas.distributorBodies.create, Dto.CreateDistributorDto>>,
  Check<Matches<typeof schemas.distributorBodies.update, Dto.UpdateDistributorDto>>,
  Check<Matches<typeof schemas.namedBodies.create, Dto.CreateFilmGroupDto>>,
  Check<Matches<typeof schemas.namedBodies.update, Dto.UpdateFilmGroupDto>>,
  Check<Matches<typeof schemas.filmBodies.create, Dto.SaveFilmDto>>,
  Check<Matches<typeof schemas.filmBodies.update, Dto.UpdateFilmDto>>,
  Check<Matches<typeof schemas.deleteCatalogBody, Dto.CatalogRevision>>,
  Check<Matches<typeof schemas.deleteFilmBody, Dto.DeleteFilmDto>>,
  Check<Matches<typeof schemas.releaseBodies.create, Dto.CreateReleaseDto>>,
  Check<Matches<typeof schemas.releaseBodies.update, Dto.UpdateReleaseDto>>,
  Check<Matches<typeof schemas.flyerSizeBodies.create, Dto.CreateFlyerSizeDto>>,
  Check<Matches<typeof schemas.flyerSizeBodies.update, Dto.UpdateFlyerSizeDto>>,
  Check<Matches<typeof schemas.flyerBodies.create, Dto.CreateFlyerDto>>,
  Check<Matches<typeof schemas.flyerBodies.update, Dto.UpdateFlyerDto>>,
  Check<Matches<typeof schemas.userFlyerBodies.create, Dto.CreateUserFlyerDto>>,
  Check<Matches<typeof schemas.userFlyerBodies.update, Dto.UpdateUserFlyerDto>>,
  Check<Matches<typeof schemas.pageQuery, Dto.PageParams>>,
  Check<Matches<typeof schemas.namedQuery, Dto.NamedQueryDto>>,
  Check<Matches<typeof schemas.distributorQuery, Dto.DistributorQueryDto>>,
  Check<Matches<typeof schemas.exchangeQuery, Dto.ExchangeQueryDto>>,
  Check<Matches<typeof schemas.filmQuery, Dto.FilmQueryDto>>,
  Check<Matches<typeof schemas.releaseOptionsQuery, Dto.ReleaseOptionsQueryDto>>,
  Check<Matches<typeof schemas.releaseQuery, Dto.ReleaseQueryDto>>,
  Check<Matches<typeof schemas.collectionQuery, Dto.CollectionQueryDto>>,
  Check<Matches<typeof schemas.flyerQuery, Dto.FlyerQueryDto>>,
  Check<Matches<typeof schemas.userFlyerQuery, Dto.UserFlyerQueryDto>>,
];
