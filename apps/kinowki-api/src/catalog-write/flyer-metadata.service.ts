import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  type FlyerMetadata,
  type ImageDto,
  type ReleaseOptionDto,
  type FlyerSizeDto,
  flyerSizeLabel,
} from '@kinowki/shared';
import { Flyer } from '../flyer/flyer.schema';
import { hasScan } from '../flyer/scan';
import { sizeLabels } from '../flyer-size/flyer-size.store';
import { Release } from '../release/release.schema';
import { UserFlyer } from '../user-flyer/user-flyer.schema';
import { changedIds, sameIds } from './reference-ids';
import type { WriteSession } from './catalog-writes';
import { type FlyerAttributes, generateFlyerMetadata, flyerName } from './flyer-metadata';

type MetadataRow = FlyerMetadata & FlyerAttributes & { _id: Types.ObjectId; releases: Types.ObjectId[] };
type StoredMetadataRow = Omit<MetadataRow, 'size'> & { size?: Types.ObjectId | null };

function toMetadataRow({ size, ...row }: StoredMetadataRow): MetadataRow {
  return { ...row, size: size == null ? size : String(size) };
}

type MetadataChanges = Partial<FlyerMetadata> & { releases?: string[]; firstScanAt?: Date };
type MetadataUpdate = { id: Types.ObjectId; fields: MetadataChanges; name?: string };
type ReleaseInput = Omit<ReleaseOptionDto, '_id'> & { _id: Types.ObjectId };
export type ReleaseChanges = Map<string, ReleaseOptionDto | null>;

const fields = {
  _id: 1,
  releases: 1,
  size: 1,
  type: 1,
  orientation: 1,
  kindNote: 1,
  note: 1,
  filterName: 1,
  sortDate: 1,
  sortName: 1,
} as const satisfies Record<keyof MetadataRow, 1>;

function compute(
  attributes: FlyerAttributes,
  ids: string[],
  releases: ReadonlyMap<string, ReleaseOptionDto | null>,
  labels: ReadonlyMap<string, string>
) {
  const resolved = ids.flatMap((id) => {
    const release = releases.get(id);
    if (release === null) return [];
    if (!release?.film)
      throw new ConflictException('Nie znaleziono powiązanej premiery lub filmu. Sprawdź powiązania ulotki.');
    return [release];
  });
  if (!resolved.length)
    throw new ConflictException(
      'Co najmniej jedna ulotka zostałaby bez premiery. Najpierw przypisz ją do innej premiery.'
    );
  return generateFlyerMetadata(attributes, resolved, labels);
}

function changes(row: MetadataRow, metadata: ReturnType<typeof generateFlyerMetadata>): MetadataUpdate {
  const fields: MetadataChanges = {};
  if (row.sortDate !== metadata.sortDate) fields.sortDate = metadata.sortDate;
  if (row.sortName !== metadata.sortName) fields.sortName = metadata.sortName;
  if (row.filterName !== metadata.filterName) fields.filterName = metadata.filterName;
  if (!sameIds(row.releases, metadata.releases)) fields.releases = metadata.releases;
  return { id: row._id, fields, name: flyerName(row) !== flyerName(metadata) ? flyerName(metadata) : undefined };
}

@Injectable()
export class FlyerMetadataService {
  constructor(
    @InjectModel(Flyer.name) private readonly flyers: Model<Flyer>,
    @InjectModel(Release.name) private readonly releases: Model<Release>,
    @InjectModel(UserFlyer.name) private readonly statuses: Model<UserFlyer>
  ) {}

  private async resolve(ids: string[], session: WriteSession, pending: ReleaseChanges = new Map()) {
    const all = new Map(pending);
    const missing = [...new Set(ids)].filter((id) => !all.has(id));
    if (missing.length) {
      const rows = await this.releases
        .aggregate<ReleaseInput>([
          { $match: { _id: { $in: missing.map((id) => new Types.ObjectId(id)) } } },
          { $lookup: { from: 'films', localField: 'film', foreignField: '_id', as: 'film' } },
          { $unwind: '$film' },
          { $project: { date: 1, releaseType: 1, note: 1, 'film.title': 1, 'film.originalTitle': 1 } },
        ])
        .option({ session })
        .exec();
      for (const row of rows) all.set(String(row._id), { ...row, _id: String(row._id) });
    }
    return all;
  }

  async forNewFlyer(attributes: FlyerAttributes & { releases: string[] }, session: WriteSession) {
    const ids = attributes.releases.map((id) => id.toLowerCase());
    const labels = await sizeLabels(this.flyers.db, [attributes.size], session, true);
    return compute(attributes, ids, await this.resolve(ids, session), labels);
  }

  async forEdit(
    id: string | Types.ObjectId,
    patch: FlyerAttributes & { releases?: string[]; images?: ImageDto[] },
    session: WriteSession
  ): Promise<MetadataUpdate & { changedReleases: string[] }> {
    const keys = ['size', 'type', 'orientation', 'kindNote', 'note'] as const;
    const scanned = hasScan(patch.images);
    if (!scanned && !patch.releases && !keys.some((key) => key in patch))
      return { id: new Types.ObjectId(id), fields: {}, changedReleases: [] };
    const stored = await this.flyers
      .findById(id, { ...fields, firstScanAt: 1 })
      .setOptions({ session })
      .lean<StoredMetadataRow & Pick<Flyer, 'firstScanAt'>>()
      .exec();
    if (!stored) throw new NotFoundException('Nie znaleziono ulotki.');
    const row = toMetadataRow(stored);
    const scanDate = scanned && !stored.firstScanAt ? { firstScanAt: new Date() } : {};
    const ids = patch.releases?.map((value) => value.toLowerCase()) ?? row.releases.map(String);
    if (sameIds(row.releases, ids) && !keys.some((key) => key in patch && row[key] !== patch[key])) {
      return { id: row._id, fields: scanDate, changedReleases: [] };
    }
    const attributes = { ...row, ...patch };
    const labels = await sizeLabels(this.flyers.db, [attributes.size], session, attributes.size !== row.size);
    const update = changes(row, compute(attributes, ids, await this.resolve(ids, session), labels));
    return { ...update, fields: { ...update.fields, ...scanDate }, changedReleases: changedIds(row.releases, ids) };
  }

  // Plan the entire edit before writing, including other films on shared flyers.
  async prepare(pending: ReleaseChanges, session: WriteSession): Promise<MetadataUpdate[]> {
    if (!pending.size) return [];
    const rows = await this.flyers
      .find({ releases: { $in: [...pending.keys()] } }, fields)
      .setOptions({ session })
      .lean<StoredMetadataRow[]>()
      .exec();
    const labels = await sizeLabels(
      this.flyers.db,
      rows.map((row) => row.size),
      session
    );
    return this.prepareRows(rows.map(toMetadataRow), labels, session, pending);
  }

  async prepareSize(size: FlyerSizeDto, session: WriteSession) {
    const rows = await this.flyers
      .find({ size: size._id }, fields)
      .setOptions({ session })
      .lean<StoredMetadataRow[]>()
      .exec();
    return this.prepareRows(rows.map(toMetadataRow), new Map([[size._id, flyerSizeLabel(size)]]), session);
  }

  private async prepareRows(
    rows: MetadataRow[],
    labels: ReadonlyMap<string, string>,
    session: WriteSession,
    pending?: ReleaseChanges
  ) {
    const releases = await this.resolve(
      rows.flatMap((row) => row.releases.map(String)),
      session,
      pending
    );
    return rows
      .map((row) => changes(row, compute(row, row.releases.map(String), releases, labels)))
      .filter((update) => Object.keys(update.fields).length);
  }

  async apply(updates: MetadataUpdate[], session: WriteSession) {
    if (!updates.length) return;
    await this.flyers.bulkWrite(
      updates.map(({ id, fields }) => ({
        updateOne: { filter: { _id: id }, update: { $set: fields, $inc: { revision: 1 } } },
      })),
      { session }
    );
    await this.syncNames(updates, session);
  }

  async syncNames(updates: MetadataUpdate[], session: WriteSession) {
    const ops = updates.flatMap(({ id, name }) =>
      name
        ? [
            {
              updateMany: { filter: { flyer: id, flyerName: { $ne: name } }, update: { $set: { flyerName: name } } },
            },
          ]
        : []
    );
    if (ops.length) await this.statuses.bulkWrite(ops, { session });
  }
}
