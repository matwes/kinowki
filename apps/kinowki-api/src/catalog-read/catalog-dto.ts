import type {
  CollectionFlyerDto,
  ExchangeFlyerDto,
  FlyerDisplayDto,
  FlyerHighlightDto,
  FlyerWithStatusesDto,
  PageDto,
  PublicFlyerStatusesDto,
  ReleaseDto,
  ReleaseLinkDto,
  StoredFlyerDto,
  UserFlyerDto,
} from '@kinowki/shared';

import { withStringId } from '../utils/string-id';
import type {
  CollectionPageRow,
  DisplayFieldsRow,
  ExchangeFlyerRow,
  FlyerDetailsRow,
  HighlightRow,
  PublicStatusesRow,
  ReleaseDetailsRow,
  ReleaseLinkRow,
  StatusesRow,
  StoredFlyerRow,
  UserFlyerRow,
} from './catalog.types';

export function toUserFlyer({ _id, user, flyer, flyerName, status, note }: UserFlyerRow): UserFlyerDto {
  return { _id: _id.toString(), user: user.toString(), flyer: flyer.toString(), flyerName, status, note };
}

export function toPublicStatuses({ have, trade, want }: PublicStatusesRow): PublicFlyerStatusesDto {
  return { have: have.map(String), trade: trade.map(String), want: want.map(String) };
}

function toStatuses(row: StatusesRow) {
  return { ...toPublicStatuses(row), userFlyer: row.userFlyer && toUserFlyer(row.userFlyer) };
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

function flyerFields(row: DisplayFieldsRow) {
  return {
    _id: row._id.toString(),
    sortName: row.sortName,
    sortDate: row.sortDate,
    kind: row.kind,
    kindNote: row.kindNote,
    note: row.note,
    type: row.type,
    size: row.size,
    orientation: row.orientation,
    images: row.images ?? [],
  };
}

function editorFields(row: StoredFlyerRow | FlyerDetailsRow) {
  return {
    ...flyerFields(row),
    revision: row.revision ?? 0,
    createdAt: row.createdAt?.toISOString(),
    filterName: row.filterName,
    highlight: row.highlight,
  };
}

export function toStoredFlyer(row: StoredFlyerRow): StoredFlyerDto {
  return { ...editorFields(row), tags: (row.tags ?? []).map(String), releases: (row.releases ?? []).map(String) };
}

export function toFlyerDetails(row: FlyerDetailsRow): FlyerWithStatusesDto {
  return {
    ...editorFields(row),
    ...toStatuses(row),
    tags: row.tags.map(({ _id, name }) => ({ _id: String(_id), name })),
    releases: row.releases.map(toRelease),
  };
}

export function toHighlight({ _id, images, releases }: HighlightRow): FlyerHighlightDto {
  return { _id: _id.toString(), images, releases: releases.map(toReleaseLink) };
}

export function displayFields(row: DisplayFieldsRow & StatusesRow): Omit<FlyerDisplayDto, 'tags'> {
  return { ...flyerFields(row), ...toStatuses(row) };
}

function byId<T extends { _id: StoredFlyerRow['_id'] | string }>(rows: T[]) {
  return new Map(rows.map((row) => [String(row._id), row]));
}

export function toCollectionPage(page: CollectionPageRow): PageDto<CollectionFlyerDto> {
  const releases = byId(page.releases);
  const films = byId(page.films);
  const statuses = byId(page.statuses);
  const tags = byId(page.tags.map(withStringId));
  const data = page.data.map((row) => {
    // Break ties here so MongoDB can use the existing binary sortDate index.
    const candidates = (row.releases ?? []).flatMap((id) => {
      const release = releases.get(String(id));
      return release?.date === row.sortDate ? (films.get(String(release.film)) ?? []) : [];
    });
    const [film] = candidates.sort(
      (a, b) => a.title.localeCompare(b.title, 'pl') || String(a._id).localeCompare(String(b._id))
    );
    const owners = statuses.get(String(row._id)) ?? { have: [], trade: [], want: [] };
    return {
      ...flyerFields(row),
      ...toStatuses(owners),
      filterName: row.filterName,
      tags: (row.tags ?? []).flatMap((id) => tags.get(String(id)) ?? []),
      film: film ? withStringId(film) : null,
    };
  });
  return { data, totalRecords: page.totalRecords };
}

export function toExchangeFlyer(row: ExchangeFlyerRow): ExchangeFlyerDto {
  return {
    ...displayFields(row),
    tags: row.tags.map(({ _id, name }) => ({ _id: String(_id), name })),
    releases: row.releases.map(toReleaseLink),
  };
}
