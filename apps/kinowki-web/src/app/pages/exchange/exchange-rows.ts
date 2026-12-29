import { UserFlyerFilter, type CollectorDto, type UserOfferDto } from '@kinowki/shared';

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

export type ExchangeSort = (typeof exchangeSorts)[number]['value'];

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

export function exchangeRows(users: CollectorDto[], current: UserOfferDto | null, sort: ExchangeSort = 'score') {
  return users
    .map((user) => {
      const id = user._id;
      const isCurrent = current?.activeUser === id;
      // The API counts refer to me, while the filters refer to the selected collector.
      const incoming = current?.offers.want[id] ?? 0;
      const outgoing = current?.offers.trade[id] ?? 0;
      const mutual = Math.min(outgoing, incoming);
      const option = (state: UserFlyerFilter, count: number) => ({
        state,
        count,
        icon: state === TRADE_MATCH ? 'pi-arrow-down-left' : state === WANT_MATCH ? 'pi-arrow-up-right' : null,
        label: filters[state].label,
        title: filters[state].title(user.name),
      });
      const collection = option(HAVE, user.haveTotal);
      const offers = [option(TRADE, user.tradeTotal), option(WANT, user.wantTotal)];
      const matches = current && !isCurrent ? [option(TRADE_MATCH, incoming), option(WANT_MATCH, outgoing)] : [];
      return {
        ...user,
        isCurrent,
        incoming,
        outgoing,
        hasMatch: mutual > 0,
        score: mutual || Math.max(outgoing, incoming),
        columns: [collection, ...(current ? matches : offers)],
        tabs: [...matches, collection, ...offers],
        other:
          current && user.otherTotals
            ? [option(UNMARKED, user.otherTotals.unmarked), option(UNWANTED, user.otherTotals.unwanted)]
            : [],
        defaultState: isCurrent ? HAVE : (matches.find((item) => item.count)?.state ?? TRADE),
      };
    })
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (sort === 'name') return a.name.localeCompare(b.name, 'pl');
      if (sort === 'have' && a.haveTotal !== b.haveTotal) return b.haveTotal - a.haveTotal;
      if ((sort === 'incoming' || sort === 'outgoing') && a[sort] !== b[sort]) return b[sort] - a[sort];
      return Number(b.hasMatch) - Number(a.hasMatch) || b.score - a.score || a.name.localeCompare(b.name);
    });
}

export type ExchangeRow = ReturnType<typeof exchangeRows>[number];

function normalize(text: string) {
  return text.toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '');
}

export function searchCollectors(users: ExchangeRow[], text: string) {
  const term = normalize(text.trim());
  return term ? users.filter((user) => normalize(user.name + ' ' + (user.city ?? '')).includes(term)) : users;
}
