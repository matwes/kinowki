import { z } from 'zod';

import {
  FlyerOrientation,
  UserFlyerFilter,
  UserFlyerStatus,
  flyerKindMap,
  flyerSizeMap,
  flyerTypeMap,
  genreMap,
  releaseTypeMap,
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

export const authBodies = {
  register: z.strictObject({ name, email, password }),
  login: z.strictObject({ email, password: z.string().min(1).max(1024) }),
  activate: z.strictObject({ token: z.jwt().max(2048) }),
  requestReset: z.strictObject({ email }),
  reset: z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), newPassword: password }),
};

const nonEmpty = (value: object) => Object.keys(value).length > 0;
export const profileBody = z.strictObject({ name: name.optional(), city }).refine(nonEmpty);

function crud<T extends z.ZodRawShape>(shape: T) {
  const create = z.strictObject(shape);
  return { create, update: create.partial().refine(nonEmpty) };
}

export const namedBodies = crud({ name: text(250) });
export const userBodies = crud({ name, city, email, password, role: z.enum(['user', 'admin']), isActive: z.boolean() });
const filmFields = {
  title: text(500),
  originalTitle: z.string().max(500).nullish(),
  firstLetter: letter,
  year: z.int().min(1000).max(9999),
  genres: z.array(genre).max(Object.keys(genreMap).length),
  description: z.string().max(20000).nullish(),
  imdb: z.int().positive().nullish(),
  group: objectId.nullish(),
};
const releaseFields = {
  date: releaseDate,
  distributors: ids,
  releaseType: choice(releaseTypeMap),
  note,
};
export const releaseBodies = crud({ ...releaseFields, film: objectId });
const newRelease = z.strictObject(releaseFields);
export const deleteFilmBody = z.strictObject({ releaseIds: z.array(objectId).optional() });
export const filmBodies = {
  create: z.strictObject({ ...filmFields, releases: z.array(newRelease).optional() }),
  update: z
    .strictObject({
      ...filmFields,
      releases: z.array(newRelease.extend({ _id: objectId.optional() })),
      deletedReleaseIds: z.array(objectId),
    })
    .partial()
    .refine(nonEmpty),
};

// Earlier clients still send computed fields. Discard these before calling the service.
const flyerBody = z.strictObject({
  sortName: z.string().optional(),
  sortDate: z.string().optional(),
  filterName: z.string().optional(),
  kind: choice(flyerKindMap),
  kindNote: note,
  type: choice(flyerTypeMap).nullish(),
  size: choice(flyerSizeMap).nullish(),
  orientation: z.enum(FlyerOrientation).nullish(),
  tags: ids,
  releases: ids.min(1).refine((values) => new Set(values.map((id) => id.toLowerCase())).size === values.length),
  note,
  highlight: z.boolean().optional(),
  images: z.array(z.strictObject({ original: text(2048), thumbnail: z.string().max(2048).nullish() })).max(100),
});
function stripMetadata<T extends { sortName?: string; sortDate?: string; filterName?: string }>(input: T) {
  const clean = { ...input };
  delete clean.sortName;
  delete clean.sortDate;
  delete clean.filterName;
  return clean;
}
export const flyerBodies = {
  create: flyerBody.transform(stripMetadata),
  update: flyerBody.partial().transform(stripMetadata).refine(nonEmpty),
};
const status = z.enum(UserFlyerStatus);
export const userFlyerBodies = {
  create: z
    .strictObject({ flyer: objectId, flyerName: z.string().optional(), status, note })
    .transform(({ flyer, status, note }) => ({ flyer, status, note })),
  update: z.strictObject({ status: status.optional(), note }).refine(nonEmpty),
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
export const distributorQuery = z.strictObject({ ...page, name: search });
export const filmQuery = z.strictObject({
  ...page,
  title: search,
  letter: letter.optional(),
  genres: z
    .string()
    .max(256)
    .transform((value) => value.split(','))
    .pipe(z.array(integer.pipe(genre)).max(Object.keys(genreMap).length))
    .optional(),
});
export const releaseOptionsQuery = z.strictObject({ ...page, film: text(250) });
export const releaseQuery = z
  .strictObject({
    ...page,
    film: search,
    distributor: objectId.optional(),
    year: integer.pipe(z.int().min(1000).max(9999)).optional(),
    month: integer.pipe(z.int().min(1).max(12)).optional(),
  })
  .refine((value) => (value.year === undefined) === (value.month === undefined));
export const flyerQuery = z.strictObject({
  ...page,
  sort: integer.pipe(z.int().min(1).max(3)).optional(),
  filterName: search,
  flyerKind: integer.pipe(choice(flyerKindMap)).optional(),
  flyerType: integer.pipe(choice(flyerTypeMap)).optional(),
  flyerSize: integer.pipe(choice(flyerSizeMap)).optional(),
  flyerTags: objectId.optional(),
});
export const userFlyerQuery = z.strictObject({ ...page, user: objectId, state: z.enum(UserFlyerFilter) });
