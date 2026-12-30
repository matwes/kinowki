import { z } from 'zod';

import {
  type FlyerMetadata,
  catalogChecks,
  contactMessageLimit,
  contactTopics,
  FlyerOrientation,
  UserFlyerFilter,
  UserFlyerStatus,
  distributorLogoMaxLength,
  distributorLogoPattern,
  exchangeSorts,
  flyerKindMap,
  flyerTypeMap,
  genreMap,
  maxFlyerReleases,
  parseFlyerSizeFilter,
  releaseTypeMap,
  userRoles,
} from '@kinowki/shared';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const text = (length: number) => z.string().trim().min(1).max(length);
const name = text(50);
const city = z.string().trim().max(50).nullish();
const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email({ pattern: z.regexes.html5Email }));
const password = z.string().min(8).max(1024).regex(/\d/);
const note = z.string().max(4000).nullish();
const letter = z.string().regex(/^[\p{L}#]$/u);
const releaseDate = z.union([z.iso.date(), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-00$/)]);
const ids = z.array(objectId).max(100);
const choice = (values: Record<number, string>) =>
  z.int().refine((value) => Object.prototype.hasOwnProperty.call(values, value));
const genre = choice(genreMap);

export const contactBody = z
  .strictObject({
    topic: z.enum(contactTopics),
    email,
    // Browser multipart encoding changes textarea line breaks from LF to CRLF.
    message: z
      .string()
      .transform((value) => value.replace(/\r\n/g, '\n'))
      .pipe(text(contactMessageLimit)),
    url: z
      .string()
      .trim()
      .max(2048)
      .pipe(z.url({ protocol: /^https?$/ }))
      .optional(),
    website: z.string().max(2048).optional(),
  })
  .refine(({ topic, url }) => !url || topic === 'Błąd w katalogu');

export const authBodies = {
  register: z.strictObject({ name, email, password }),
  login: z.strictObject({ email, password: z.string().min(1).max(1024) }),
  activate: z.strictObject({ token: z.jwt().max(2048) }),
  resendActivation: z.strictObject({ email }),
  requestReset: z.strictObject({ email }),
  reset: z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), newPassword: password }),
};

const nonEmpty = (value: object) => Object.keys(value).length > 0;
export const profileBody = z
  .strictObject({ name: name.optional(), city, colorFlyerTiles: z.boolean().optional() })
  .refine(nonEmpty);

function crud<T extends z.ZodRawShape>(shape: T) {
  const create = z.strictObject(shape);
  return { create, update: create.partial().refine(nonEmpty) };
}

const revision = z.int().nonnegative();
export const deleteCatalogBody = z.strictObject({ revision });
const dimension = z.int().min(5).max(9995);
const flyerSize = z.strictObject({ width: dimension, height: dimension, name: name.nullish() });
export const flyerSizeBodies = { create: flyerSize, update: flyerSize.extend({ revision }) };
const hasChanges = (value: object) => Object.keys(value).some((key) => key !== 'revision');
const named = z.strictObject({ name: text(250) });
export const namedBodies = { create: named, update: named.extend({ revision }) };
const distributor = named.extend({ logo: text(distributorLogoMaxLength).regex(distributorLogoPattern).nullish() });
export const distributorBodies = { create: distributor, update: distributor.extend({ revision }) };
export const userBodies = crud({ name, city, email, password, role: z.enum(userRoles), isActive: z.boolean() });
const filmFields = {
  title: text(500),
  originalTitle: z.string().max(500).nullish(),
  firstLetter: letter.optional(),
  year: z.int().min(1000).max(9999),
  genres: z.array(genre).max(Object.keys(genreMap).length),
  description: z.string().max(20000).nullish(),
  imdb: z.int().positive().nullish(),
  filmweb: z.int().positive().nullish(),
  group: objectId.nullish(),
};
const releaseFields = {
  date: releaseDate,
  distributors: ids,
  releaseType: choice(releaseTypeMap),
  note,
};
const releaseBody = z.strictObject({ ...releaseFields, film: objectId });
export const releaseBodies = {
  create: releaseBody,
  update: releaseBody.partial().extend({ revision }).refine(hasChanges),
};
const newRelease = z.strictObject(releaseFields);
export const deleteFilmBody = deleteCatalogBody.extend({ releaseIds: z.array(objectId).optional() });
// Older clients send this derived field. Only the server determines its value.
function stripFirstLetter<T extends { firstLetter?: string }>(input: T): Omit<T, 'firstLetter'> {
  const clean = { ...input };
  delete clean.firstLetter;
  return clean;
}

export const filmBodies = {
  create: z.strictObject({ ...filmFields, releases: z.array(newRelease).optional() }).transform(stripFirstLetter),
  update: z
    .strictObject({
      ...filmFields,
      releases: z.array(newRelease.extend({ _id: objectId.optional() })),
      deletedReleaseIds: z.array(objectId),
    })
    .partial()
    .extend({ revision })
    .transform(stripFirstLetter)
    .refine(hasChanges),
};

// Earlier clients still send computed fields. Discard these before calling the service.
const flyerBody = z.strictObject({
  sortName: z.string().optional(),
  sortDate: z.string().optional(),
  filterName: z.string().optional(),
  kind: choice(flyerKindMap),
  kindNote: note,
  type: choice(flyerTypeMap).nullish(),
  size: objectId.toLowerCase().nullish(),
  orientation: z.enum(FlyerOrientation).nullish(),
  tags: ids,
  releases: z
    .array(objectId)
    .max(maxFlyerReleases)
    .min(1)
    .refine((values) => new Set(values.map((id) => id.toLowerCase())).size === values.length),
  note,
  images: z.array(z.strictObject({ original: text(2048), thumbnail: z.string().max(2048).nullish() })).max(100),
});
function stripMetadata<T extends Partial<FlyerMetadata>>(input: T): Omit<T, keyof FlyerMetadata> {
  const clean = { ...input };
  delete clean.sortName;
  delete clean.sortDate;
  delete clean.filterName;
  return clean;
}
export const flyerBodies = {
  create: flyerBody.transform(stripMetadata),
  update: flyerBody.partial().extend({ revision }).transform(stripMetadata).refine(hasChanges),
};
const status = z.enum(UserFlyerStatus);
const inCollection = z.boolean().optional();
export const userFlyerBodies = {
  create: z
    .strictObject({ flyer: objectId, flyerName: z.string().optional(), status, inCollection, note })
    .transform(({ flyer, status, inCollection, note }) => ({
      flyer,
      status,
      ...(inCollection !== undefined && { inCollection }),
      ...(note !== undefined && { note }),
    })),
  update: z.strictObject({ status: status.optional(), inCollection, note }).refine(nonEmpty),
};

// Only decimal strings from the query string can become numbers.
const integer = z
  .string()
  .regex(/^\d{1,7}$/)
  .transform(Number);
const page = {
  first: integer.pipe(z.int().max(1000000)).default(0),
  rows: integer.pipe(z.int().min(1).max(100)).default(100),
};
const search = text(250).optional();
export const pageQuery = z.strictObject(page);
export const namedQuery = z.strictObject({ ...page, name: search });
const activityQuery = namedQuery.extend({ activity: z.enum(['active', 'archive']).optional() });
export const distributorQuery = activityQuery;
export const exchangeQuery = activityQuery.extend({
  rows: page.rows.default(15),
  sort: z.enum(exchangeSorts).optional(),
});
export const filmQuery = z.strictObject({
  ...page,
  title: search,
  letter: letter.optional(),
  withFlyers: z.literal('1').optional(),
  genres: z
    .string()
    .max(256)
    .transform((value) => value.split(','))
    .pipe(z.array(integer.pipe(genre)).max(Object.keys(genreMap).length))
    .optional(),
});
export const releaseOptionsQuery = z.strictObject({ ...page, film: text(250) });
const queryYear = integer.pipe(z.int().min(1000).max(9999));
export const catalogAuditQuery = pageQuery
  .extend({ check: z.enum(catalogChecks), year: queryYear.optional() })
  .refine(({ check, year }) => (check === 'mini') === (year !== undefined));
export const collectionQuery = z.strictObject({ year: queryYear, first: page.first });
export const releaseQuery = z
  .strictObject({
    ...page,
    film: search,
    distributor: objectId.optional(),
    omitStats: z.literal('1').optional(),
    withFlyers: z.literal('1').optional(),
    year: queryYear.optional(),
    month: integer.pipe(z.int().min(1).max(12)).optional(),
  })
  .refine(
    ({ year, month, distributor, withFlyers, omitStats }) =>
      (distributor || (!withFlyers && !omitStats)) && (month ? !!year : !year || !!distributor)
  );
export const flyerQuery = z.strictObject({
  ...page,
  sort: integer.pipe(z.int().min(1).max(3)).optional(),
  filterName: search,
  flyerKind: integer.pipe(choice(flyerKindMap)).optional(),
  flyerType: integer.pipe(choice(flyerTypeMap)).optional(),
  flyerSize: z.string().transform(parseFlyerSizeFilter).pipe(z.string()).optional(),
  flyerTags: objectId.optional(),
});
export const userFlyerQuery = z.strictObject({ ...page, user: objectId, state: z.enum(UserFlyerFilter) });
