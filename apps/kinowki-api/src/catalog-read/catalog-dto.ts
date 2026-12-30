import { summarizeFlyerReleases } from '@kinowki/shared';
import type {
  CollectionFlyerDto,
  ExchangeFlyerDto,
  FlyerDto,
  FlyerPassportDto,
  GalleryFlyerDto,
  LargeFlyerDto,
  PageDto,
  FlyerStatusesDto,
  PublicFlyerStatusesDto,
  ReleaseDto,
  ReleaseLinkDto,
  SmallFlyerDto,
  StoredFlyerDto,
  UserFlyerDto,
} from '@kinowki/shared';

import { withStringId } from '../utils/string-id';
import type {
  CollectionPageRow,
  ExchangeFlyerRow,
  FlyerDetailsRow,
  FlyerRow,
  FlyerEditRow,
  FlyerPassportRow,
  PublicStatusesRow,
  ReleaseDetailsRow,
  ReleaseLinkRow,
  ScanRow,
  StatusesRow,
  StoredFlyerRow,
  UserFlyerRow,
} from './catalog.types';

export function toUserFlyer({ _id, user, flyer, flyerName, status, inCollection, note }: UserFlyerRow): UserFlyerDto {
  return {
    _id: _id.toString(),
    user: user.toString(),
    flyer: flyer.toString(),
    flyerName,
    status,
    ...(inCollection === false && { inCollection }),
    note,
  };
}

export function toPublicStatuses({ have, trade, tradeOnlyCount, want }: PublicStatusesRow): PublicFlyerStatusesDto {
  return {
    have: have.map(String),
    trade: trade.map(String),
    ...(tradeOnlyCount && { tradeOnlyCount }),
    want: want.map(String),
  };
}

function toStatuses(row: StatusesRow): FlyerStatusesDto {
  const { userFlyer } = row;
  return {
    ...toPublicStatuses(row),
    userFlyer: userFlyer && {
      _id: String(userFlyer._id),
      user: String(userFlyer.user),
      status: userFlyer.status,
      inCollection: userFlyer.inCollection,
      note: userFlyer.note,
    },
  };
}

export function toRelease({ _id, film, distributors, ...release }: ReleaseDetailsRow): ReleaseDto {
  return {
    ...release,
    revision: release.revision ?? 0,
    _id: _id.toString(),
    film: film && withStringId(film),
    distributors: distributors.map(withStringId),
  };
}

function toReleaseLink({ _id, date, film }: ReleaseLinkRow): ReleaseLinkDto {
  return { _id: _id.toString(), date, film: film && { _id: film._id.toString(), title: film.title } };
}

function flyerAttributes(row: StoredFlyerRow | FlyerPassportRow) {
  return {
    _id: row._id.toString(),
    kind: row.kind,
    kindNote: row.kindNote,
    note: row.note,
    type: row.type,
    size: row.size == null ? row.size : String(row.size),
    orientation: row.orientation,
  };
}

function editorFields(row: StoredFlyerRow | FlyerEditRow) {
  return {
    images: row.images ?? [],
    revision: row.revision ?? 0,
    filterName: row.filterName,
  };
}

export function toStoredFlyer(row: StoredFlyerRow): StoredFlyerDto {
  return {
    ...flyerAttributes(row),
    ...editorFields(row),
    sortDate: row.sortDate,
    sortName: row.sortName,
    createdAt: row.createdAt?.toISOString(),
    tags: (row.tags ?? []).map(String),
    releases: (row.releases ?? []).map(String),
  };
}

export function toFlyerPassport(row: FlyerPassportRow): FlyerPassportDto {
  return {
    ...flyerAttributes(row),
    tags: row.tags.map(({ _id, name }) => ({ _id: String(_id), name })),
    releases: row.releases.map(({ _id, date, releaseType, note, film, distributors, flyerCount }) => ({
      flyerCount,
      _id: String(_id),
      date,
      releaseType,
      note,
      film: film && {
        _id: String(film._id),
        title: film.title,
        originalTitle: film.originalTitle,
        year: film.year,
        imdb: film.imdb,
        filmweb: film.filmweb,
        genres: film.genres ?? [],
      },
      distributors: distributors.map(({ _id, name, logo }) => ({ _id: String(_id), name, logo })),
    })),
  };
}

export function toFlyerEdit(row: FlyerEditRow): FlyerDto {
  return { ...toFlyerPassport(row), ...editorFields(row) };
}

export function toFlyerDetails(row: FlyerDetailsRow): LargeFlyerDto {
  return { ...toFlyerEdit(row), ...toStatuses(row) };
}

export function toSmallFlyer(row: ScanRow & StatusesRow): SmallFlyerDto {
  return { _id: String(row._id), images: row.images ?? [], orientation: row.orientation, ...toStatuses(row) };
}

export function toGalleryFlyer(row: FlyerRow): GalleryFlyerDto {
  const { type, size, note, kindNote } = row;
  return { ...toSmallFlyer(row), type, size: size?.toString(), note, kindNote };
}

function byId<T extends { _id: StoredFlyerRow['_id'] }>(rows: T[]) {
  return new Map(rows.map((row) => [String(row._id), row]));
}

export function toCollectionPage(page: CollectionPageRow): PageDto<CollectionFlyerDto> {
  const releases = byId(page.releases);
  const films = byId(page.films);
  const statuses = byId(page.statuses);
  const data = page.data.map((row) => {
    const candidates = (row.releases ?? []).flatMap((id) => {
      const release = releases.get(String(id));
      const film = release && films.get(String(release.film));
      return release && film ? [{ date: release.date, film: withStringId(film) }] : [];
    });
    const { primary, filmCount } = summarizeFlyerReleases(candidates);
    const owners = statuses.get(String(row._id)) ?? { have: [], trade: [], want: [] };
    return {
      ...toSmallFlyer({ ...row, ...owners }),
      sortDate: row.sortDate,
      sortName: row.sortName,
      filterName: row.filterName,
      film: primary?.film ?? null,
      filmCount,
    };
  });
  return { data, totalRecords: page.totalRecords };
}

export function toExchangeFlyer(row: ExchangeFlyerRow): ExchangeFlyerDto {
  return {
    ...toSmallFlyer(row),
    sortDate: row.sortDate,
    releases: row.releases.map(toReleaseLink),
  };
}
