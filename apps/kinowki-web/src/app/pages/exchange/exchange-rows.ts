import { UserFlyerFilter, type CollectorDto, type UserOfferDto } from '@kinowki/shared';

export interface ExchangeSelection {
  user: string;
  state: UserFlyerFilter;
}

function option(user: string, state: UserFlyerFilter, count: number) {
  return { label: String(count), value: { user, state } };
}

export function exchangeRows(users: CollectorDto[], current: UserOfferDto | null) {
  const { HAVE, TRADE, WANT, TRADE_MATCH, WANT_MATCH } = UserFlyerFilter;
  return users
    .map((user) => {
      const id = user._id;
      const outgoing = current?.offers.trade[id] ?? 0;
      const incoming = current?.offers.want[id] ?? 0;
      // Buttons refer to the selected collector. The API counts refer to me.
      const trade = [option(id, TRADE, user.tradeTotal)];
      const want = [option(id, WANT, user.wantTotal)];
      if (incoming) trade.push(option(id, TRADE_MATCH, incoming));
      if (outgoing) want.push(option(id, WANT_MATCH, outgoing));

      const mutual = Math.min(outgoing, incoming);
      return {
        ...user,
        isCurrent: current?.activeUser === id,
        hasMatch: mutual > 0,
        score: mutual || Math.max(outgoing, incoming),
        collection: [option(id, HAVE, user.haveTotal)],
        trade,
        want,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) ||
        Number(b.hasMatch) - Number(a.hasMatch) ||
        b.score - a.score ||
        a.name.localeCompare(b.name)
    );
}

export type ExchangeRow = ReturnType<typeof exchangeRows>[number];

const titles: Record<UserFlyerFilter, (name: string) => string> = {
  [UserFlyerFilter.HAVE]: (name) => 'Ulotki w kolekcji ' + name,
  [UserFlyerFilter.TRADE]: (name) => 'Ulotki na wymianę ' + name,
  [UserFlyerFilter.TRADE_MATCH]: (name) => 'Ulotki na wymianę ' + name + ', których szukam',
  [UserFlyerFilter.WANT]: (name) => 'Ulotki poszukiwane przez ' + name,
  [UserFlyerFilter.WANT_MATCH]: (name) => 'Ulotki poszukiwane przez ' + name + ', które mam na wymianę',
};

export function exchangeTitle(selection: ExchangeSelection | null, name?: string) {
  if (!selection) return 'Wybierz kolekcję do przeglądania klikając na przycisk z liczbą z listy użytkowników';
  if (!name) return '';
  return titles[selection.state](name);
}
