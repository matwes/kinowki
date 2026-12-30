import { UserFlyerFilter, type ExchangeCollectorDto, type ExchangeSort } from '@kinowki/shared';

export interface ExchangeSelection {
  user: string;
  state: UserFlyerFilter;
}

const exchangeSorts = [
  { value: 'score', label: 'Najlepsza trafność' },
  { value: 'have', label: 'Największa kolekcja' },
  { value: 'incoming', label: 'Najwięcej do zdobycia' },
  { value: 'outgoing', label: 'Najwięcej do oddania' },
  { value: 'name', label: 'Nick A–Z' },
] as const;
const publicSorts = exchangeSorts.filter(({ value }) => value === 'have' || value === 'name');

export function sortOptions(personal: boolean) {
  return personal ? exchangeSorts : publicSorts;
}

export function readExchangeSort(value: string | null, personal: boolean): ExchangeSort {
  return sortOptions(personal).find((option) => option.value === value)?.value ?? (personal ? 'score' : 'name');
}

const { HAVE, TRADE, WANT, TRADE_MATCH, WANT_MATCH, UNMARKED, UNWANTED } = UserFlyerFilter;
const filters = {
  [HAVE]: { label: 'Kolekcja', title: (name: string) => 'Ulotki w kolekcji ' + name },
  [TRADE]: { label: 'Na wymianę', title: (name: string) => 'Ulotki na wymianę ' + name },
  [WANT]: { label: 'Poszukiwane', title: (name: string) => 'Ulotki poszukiwane przez ' + name },
  [UNMARKED]: { label: 'Nieoznaczone', title: (name: string) => 'Ulotki nieoznaczone przez ' + name },
  [UNWANTED]: {
    label: 'Nie interesuje mnie',
    title: (name: string) => 'Ulotki oznaczone przez ' + name + ' jako „Nie interesuje mnie”',
  },
  [TRADE_MATCH]: { label: 'Mogę zdobyć', title: (name: string) => 'Ulotki na wymianę ' + name + ', których szukam' },
  [WANT_MATCH]: {
    label: 'Mogę oddać',
    title: (name: string) => 'Ulotki poszukiwane przez ' + name + ', które mam na wymianę',
  },
};

export function exchangeRow(user: ExchangeCollectorDto, viewerId: string | null) {
  const isCurrent = viewerId === user._id;
  const option = (state: UserFlyerFilter, count: number) => ({
    state,
    count,
    icon: state === TRADE_MATCH ? 'pi-arrow-down-left' : state === WANT_MATCH ? 'pi-arrow-up-right' : null,
    label: filters[state].label,
    title: filters[state].title(user.name),
  });
  const collection = option(HAVE, user.haveTotal);
  const offers = [option(TRADE, user.tradeTotal), option(WANT, user.wantTotal)];
  const matches = viewerId && !isCurrent ? [option(TRADE_MATCH, user.incoming), option(WANT_MATCH, user.outgoing)] : [];
  return {
    ...user,
    isCurrent,
    columns: [collection, ...(viewerId ? matches : offers)],
    tabs: [...matches, collection, ...offers],
    other:
      viewerId && user.otherTotals
        ? [option(UNMARKED, user.otherTotals.unmarked), option(UNWANTED, user.otherTotals.unwanted)]
        : [],
    defaultState: isCurrent ? HAVE : (matches.find((item) => item.count)?.state ?? TRADE),
  };
}

export type ExchangeRow = ReturnType<typeof exchangeRow>;
