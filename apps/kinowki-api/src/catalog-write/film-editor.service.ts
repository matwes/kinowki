import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import type { CreateReleaseDto, FilmReleaseInput, SaveFilmDto, UpdateFilmDto, UpdateReleaseDto } from '@kinowki/shared';

import { DistributorStatsService } from '../distributor/distributor-stats.service';
import { Distributor } from '../distributor/distributor.schema';
import { FilmGroup } from '../film-group/film-group.schema';
import { toFilmDto } from '../film/film-dto';
import { Film } from '../film/film.schema';
import { toStoredRelease } from '../release/stored-release';
import { Release } from '../release/release.schema';
import { CatalogWrites, type WriteSession } from './catalog-writes';
import { atRevision, checkRevision, missingOrChanged } from './revision';
import { refreshFilmFlyerCounts } from './film-flyer-counts';
import { filmFirstLetter } from './film-first-letter';
import { FlyerMetadataService, type ReleaseChanges } from './flyer-metadata.service';
import { changedIds, requireReferences, sameIds } from './reference-ids';

type Id = string | Types.ObjectId;
type ReleaseRow = Release & { _id: Types.ObjectId };

function affectsName(before: ReleaseRow, after: Pick<Release, 'date' | 'note' | 'releaseType'>) {
  return before.date !== after.date || before.note !== after.note || before.releaseType !== after.releaseType;
}

function affectedDistributors(before: ReleaseRow, after: { date: string; distributors: Id[] }) {
  return before.date === after.date
    ? changedIds(before.distributors, after.distributors)
    : [...before.distributors, ...after.distributors];
}

// An omitted release is unchanged. Only explicitly listed IDs may be removed.
function planReleases(
  filmId: Types.ObjectId,
  rows: ReleaseRow[],
  releases: FilmReleaseInput[],
  deletedReleaseIds: string[],
  title: Pick<Film, 'title' | 'originalTitle'>,
  renamed: boolean
) {
  const current = new Map(rows.map((row) => [String(row._id), row]));
  const seen = new Set<string>();
  const take = (id: string) => {
    const key = id.toLowerCase();
    if (seen.has(key)) throw new BadRequestException('Powtórzona premiera.');
    seen.add(key);
    const row = current.get(key);
    if (!row) {
      throw new ConflictException('Premiera nie należy do tego filmu lub już nie istnieje. Odśwież listę filmów.');
    }
    return row;
  };
  const pending: ReleaseChanges = new Map();
  if (renamed) {
    for (const row of rows)
      pending.set(String(row._id), {
        _id: String(row._id),
        film: title,
        date: row.date,
        note: row.note,
        releaseType: row.releaseType,
      });
  }
  const removed = deletedReleaseIds.map(take);
  const distributors: Id[] = removed.flatMap((row) => row.distributors);
  for (const row of removed) pending.set(String(row._id), null);
  const updates: { id: Types.ObjectId; data: Omit<FilmReleaseInput, '_id'> }[] = [];
  const inserts: CreateReleaseDto[] = [];
  for (const { _id, ...data } of releases) {
    if (!_id) {
      distributors.push(...data.distributors);
      inserts.push({ ...data, film: String(filmId) });
      continue;
    }
    const before = take(_id);
    const after = { ...data, note: data.note === undefined ? before.note : data.note };
    distributors.push(...affectedDistributors(before, after));
    const changed = affectsName(before, after);
    if (changed) pending.set(String(before._id), { ...after, film: title, _id: String(before._id) });
    if (changed || !sameIds(before.distributors, data.distributors)) updates.push({ id: before._id, data: after });
  }

  return { pending, removed: removed.map((row) => row._id), updates, inserts, distributors };
}

@Injectable()
export class FilmEditorService {
  constructor(
    @InjectModel(Film.name) private readonly films: Model<Film>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(FilmGroup.name) private readonly groups: Model<FilmGroup>,
    @InjectModel(Distributor.name) private readonly distributors: Model<Distributor>,
    private readonly writes: CatalogWrites,
    private readonly stats: DistributorStatsService,
    private readonly metadata: FlyerMetadataService
  ) {}

  private async checkReferences(session: WriteSession, distributors: string[] = [], group?: string | null) {
    if (group) {
      await requireReferences(
        this.groups,
        [group],
        session,
        'Wybrana grupa filmowa już nie istnieje. Odśwież stronę i wybierz grupę ponownie.'
      );
    }
    await requireReferences(
      this.distributors,
      distributors,
      session,
      'Jeden z wybranych dystrybutorów już nie istnieje. Odśwież stronę i popraw listę dystrybutorów.'
    );
  }

  private async film(id: Id, session: WriteSession) {
    const film = await this.films.findById(id).setOptions({ session }).exec();
    if (!film) throw new NotFoundException('Nie znaleziono filmu.');
    return film;
  }

  create({ releases = [], ...input }: SaveFilmDto) {
    return this.writes.run(async (session) => {
      const distributors = releases.flatMap((release) => release.distributors);
      await this.checkReferences(session, distributors, input.group);
      const film = new this.films({ ...input, firstLetter: filmFirstLetter(input.title) });
      const rows = releases.map((release) => new this.releases({ ...release, film: film._id }));
      for (const row of rows) await row.validate();
      await film.save({ session });
      if (rows.length) {
        await this.releases.insertMany(rows, { session });
        await this.stats.refresh(distributors, session);
      }
      return toFilmDto(film);
    });
  }

  update(id: Id, { revision, releases = [], deletedReleaseIds = [], ...patch }: UpdateFilmDto) {
    return this.writes.run(async (session) => {
      const film = await this.film(id, session);
      checkRevision(film, revision);
      film.set(patch);
      if (film.isModified('title') || !film.firstLetter) film.firstLetter = filmFirstLetter(film.title);
      const renamed = film.isModified('title') || film.isModified('originalTitle');
      const rows =
        renamed || releases.length || deletedReleaseIds.length
          ? await this.releases.find({ film: id }).setOptions({ session }).lean<ReleaseRow[]>().exec()
          : [];
      const { pending, removed, updates, inserts, distributors } = planReleases(
        film._id,
        rows,
        releases,
        deletedReleaseIds,
        { title: film.title, originalTitle: film.originalTitle },
        renamed
      );
      const assigned = [
        ...updates.flatMap(({ data }) => data.distributors),
        ...inserts.flatMap((row) => row.distributors),
      ];
      await this.checkReferences(session, assigned, film.isModified('group') ? patch.group : undefined);
      const changes = await this.metadata.prepare(pending, session);
      if (film.isModified() || updates.length || inserts.length || removed.length) {
        const result = await this.films.updateOne(
          atRevision(id, revision),
          { $set: { ...patch, firstLetter: film.firstLetter }, $inc: { revision: 1 } },
          { session, runValidators: true }
        );
        if (!result.matchedCount) return missingOrChanged(this.films, id, session);
        film.revision = revision + 1;
      }
      if (updates.length || inserts.length) {
        await this.releases.bulkWrite(
          [
            ...updates.map(({ id, data }) => ({
              updateOne: { filter: { _id: id, film: film._id }, update: { $set: data, $inc: { revision: 1 } } },
            })),
            ...inserts.map((document) => ({ insertOne: { document } })),
          ],
          { session }
        );
      }
      await this.metadata.apply(changes, session);
      if (removed.length) {
        await this.releases.deleteMany({ _id: { $in: removed }, film: id }, { session });
        if (changes.some(({ fields }) => fields.releases)) {
          await refreshFilmFlyerCounts(this.films.db, [film._id], session);
        }
      }
      await this.stats.refresh(distributors, session);
      return toFilmDto(film);
    });
  }

  deleteFilm(id: Id, revision: number, releaseIds: string[]) {
    return this.writes.run(async (session) => {
      const releases = await this.releases
        .find({ film: id }, { distributors: 1 })
        .setOptions({ session })
        .lean()
        .exec();
      const ids = releases.map((row) => row._id);
      const expected = new Set(releaseIds.map((key) => key.toLowerCase()));
      if (ids.length !== expected.size || ids.some((key) => !expected.has(String(key)))) {
        throw new ConflictException('Lista premier filmu uległa zmianie. Odśwież ją przed usunięciem.');
      }
      const film = await this.films.findById(id).setOptions({ session }).lean().exec();
      if (!film) throw new NotFoundException('Nie znaleziono filmu.');
      checkRevision(film, revision);
      const changes = await this.metadata.prepare(new Map(ids.map((key) => [String(key), null])), session);
      await this.metadata.apply(changes, session);
      if (ids.length) await this.releases.deleteMany({ film: id, _id: { $in: ids } }, { session });
      const deleted = await this.films.deleteOne(atRevision(id, revision), { session });
      if (!deleted.deletedCount) return missingOrChanged(this.films, id, session);
      await this.stats.refresh(
        releases.flatMap((row) => row.distributors),
        session
      );
      return toFilmDto(film);
    });
  }

  createRelease(input: CreateReleaseDto) {
    return this.writes.run(async (session) => {
      await this.checkReferences(session, input.distributors);
      const parent = await this.films.updateOne({ _id: input.film }, { $inc: { revision: 1 } }, { session });
      if (!parent.matchedCount) throw new NotFoundException('Nie znaleziono filmu.');
      const saved = await new this.releases(input).save({ session });
      await this.stats.refresh(saved.distributors, session);
      return toStoredRelease(saved);
    });
  }

  updateRelease(id: Id, { revision, ...patch }: UpdateReleaseDto) {
    return this.writes.run(async (session) => {
      const before = await this.releases.findById(id).setOptions({ session }).lean<ReleaseRow>().exec();
      if (!before) throw new NotFoundException('Nie znaleziono premiery.');
      checkRevision(before, revision);
      await this.checkReferences(session, patch.distributors);
      const next = { ...before, ...patch };
      const pending: ReleaseChanges = new Map();
      if (!before.film.equals(next.film) || affectsName(before, next)) {
        const { title, originalTitle } = await this.film(next.film, session);
        const key = String(before._id);
        pending.set(key, {
          _id: key,
          film: { title, originalTitle },
          date: next.date,
          releaseType: next.releaseType,
          note: next.note,
        });
      }
      const changes = await this.metadata.prepare(pending, session);
      const saved = await this.releases
        .findOneAndUpdate(
          atRevision(id, revision),
          { $set: patch, $inc: { revision: 1 } },
          { new: true, runValidators: true, session }
        )
        .lean()
        .exec();
      if (!saved) return missingOrChanged(this.releases, id, session);
      await this.films.updateMany({ _id: { $in: [before.film, saved.film] } }, { $inc: { revision: 1 } }, { session });
      await this.metadata.apply(changes, session);
      if (!before.film.equals(saved.film)) {
        await refreshFilmFlyerCounts(this.films.db, [before.film, saved.film], session);
      }
      await this.stats.refresh(affectedDistributors(before, next), session);
      return toStoredRelease(saved);
    });
  }

  deleteRelease(id: Id, revision: number) {
    return this.writes.run(async (session) => {
      const row = await this.releases.findById(id).setOptions({ session }).lean().exec();
      if (!row) throw new NotFoundException('Nie znaleziono premiery.');
      checkRevision(row, revision);
      const changes = await this.metadata.prepare(new Map([[String(row._id), null]]), session);
      await this.metadata.apply(changes, session);
      const deleted = await this.releases.deleteOne(atRevision(id, revision), { session });
      if (!deleted.deletedCount) return missingOrChanged(this.releases, id, session);
      await this.films.updateOne({ _id: row.film }, { $inc: { revision: 1 } }, { session });
      if (changes.length) await refreshFilmFlyerCounts(this.films.db, [row.film], session);
      await this.stats.refresh(row.distributors, session);
      return toStoredRelease(row);
    });
  }
}
