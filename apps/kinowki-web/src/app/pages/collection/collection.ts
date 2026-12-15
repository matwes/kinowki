import { type CollectionFlyerDto, UserFlyerStatus } from '@kinowki/shared';
import { type QueryParams, searchText } from '../../shared/list/list-query';
import { years } from '../../shared/utils/calendar-years';

export const sorts = [
  { label: 'Alfabetycznie A–Z', value: 'az' },
  { label: 'Alfabetycznie Z–A', value: 'za' },
  { label: 'Od najstarszej', value: 'oldest' },
  { label: 'Od najnowszej', value: 'newest' },
  { label: 'Najrzadsze', value: 'rare' },
  { label: 'Najpopularniejsze', value: 'popular' },
  { label: 'Najczęściej poszukiwane', value: 'wanted' },
] as const;

export const categories = [
  { key: 'all', label: 'Wszystkie', icon: 'pi-images' },
  { key: 'have', label: 'Posiadam', icon: 'pi-check' },
  { key: 'trade', label: 'Na wymianę', icon: 'pi-arrow-right-arrow-left' },
  { key: 'want', label: 'Szukam', icon: 'pi-search' },
  { key: 'unwanted', label: 'Nie interesują mnie', icon: 'pi-ban' },
  { key: 'unmarked', label: 'Nieoznaczone', icon: 'pi-question' },
] as const;

export const extraFilters = [
  { key: 'missing', label: 'Brakuje mi', description: 'Poszukiwane i nieoznaczone' },
  { key: 'available', label: 'Mogę zdobyć', description: 'Szukam i ktoś ma na wymianę' },
] as const;

type Filter = (typeof categories)[number]['key'] | (typeof extraFilters)[number]['key'];
type Sort = (typeof sorts)[number]['value'];

export interface CollectionQuery {
  year: number;
  month: number;
  title: string;
  status: Filter;
  sort: Sort;
}

function validSort(candidate: string | null) {
  return sorts.find(({ value }) => value === candidate)?.value;
}

export function readCollection(params: QueryParams, preferredSort: string | null = null): CollectionQuery {
  const year = Number(params.get('r'));
  const month = Number(params.get('m'));
  return {
    year: years.includes(year) ? year : new Date().getFullYear(),
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : 0,
    title: searchText(params.get('tytul')) ?? '',
    status: [...categories, ...extraFilters].find(({ key }) => key === params.get('status'))?.key ?? 'all',
    sort: validSort(params.get('sort')) ?? validSort(preferredSort) ?? 'az',
  };
}

export function writeCollection({ year, month, title, status, sort }: CollectionQuery) {
  return {
    r: year,
    m: month || undefined,
    tytul: title.trim() || undefined,
    status: status === 'all' ? undefined : status,
    sort,
  };
}

function category(flyer: CollectionFlyerDto) {
  switch (flyer.userFlyer?.status) {
    case UserFlyerStatus.HAVE:
      return 'have';
    case UserFlyerStatus.TRADE:
      return 'trade';
    case UserFlyerStatus.WANT:
      return 'want';
    case UserFlyerStatus.UNWANTED:
      return 'unwanted';
    default:
      return 'unmarked';
  }
}

function matches(flyer: CollectionFlyerDto, status: Filter) {
  const state = category(flyer);
  switch (status) {
    case 'all':
      return true;
    case 'have':
      return state === 'have' || state === 'trade';
    case 'missing':
      return state === 'want' || state === 'unmarked';
    case 'available':
      return state === 'want' && flyer.trade.some((id) => id !== flyer.userFlyer?.user);
    default:
      return state === status;
  }
}

export function collectionStats(items: CollectionFlyerDto[]) {
  const counts = { all: items.length, have: 0, trade: 0, want: 0, unwanted: 0, unmarked: 0, missing: 0, available: 0 };
  for (const item of items) {
    counts[category(item)]++;
    if (matches(item, 'available')) counts.available++;
  }
  counts.missing = counts.want + counts.unmarked;
  counts.have += counts.trade;
  const percent = counts.all ? Math.floor((100 * counts.have) / counts.all) : 0;
  return { ...counts, percent };
}

const alphabet = new Intl.Collator('pl', { sensitivity: 'base' });
const owners = (item: CollectionFlyerDto) => item.have.length + item.trade.length;

function compare(a: CollectionFlyerDto, b: CollectionFlyerDto, sort: Sort) {
  switch (sort) {
    case 'oldest':
      return a.sortDate.localeCompare(b.sortDate);
    case 'newest':
      return b.sortDate.localeCompare(a.sortDate);
    case 'rare':
      return owners(a) - owners(b);
    case 'popular':
      return owners(b) - owners(a);
    case 'wanted':
      return b.want.length - a.want.length;
    case 'az':
      return compareTitle(a, b);
    case 'za':
      return compareTitle(b, a);
  }
}

function compareTitle(a: CollectionFlyerDto, b: CollectionFlyerDto) {
  return alphabet.compare(a.film?.title ?? a.sortName, b.film?.title ?? b.sortName);
}

export function collectionView(items: CollectionFlyerDto[], query: CollectionQuery) {
  const title = query.title.toLowerCase().trim();
  return items
    .filter(
      (item) =>
        matches(item, query.status) &&
        (!query.month || Number(item.sortDate.slice(5, 7)) === query.month) &&
        (!title || item.filterName.toLowerCase().includes(title))
    )
    .sort(
      (a, b) =>
        compare(a, b, query.sort) ||
        compareTitle(a, b) ||
        alphabet.compare(a.sortName, b.sortName) ||
        a._id.localeCompare(b._id)
    );
}
