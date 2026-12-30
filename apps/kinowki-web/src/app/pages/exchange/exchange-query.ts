import { UserFlyerFilter } from '@kinowki/shared';

import { objectId, offset, readActivity, writeActivity, type QueryParams } from '../../shared/list/list-query';

export const collectorPageSize = 15;
export const exchangePageSize = 18;

export function readExchangePage(params: QueryParams) {
  const user = objectId(params.get('uzytkownik'));
  const state = Object.values(UserFlyerFilter).find((filter) => filter === params.get('status'));
  const selection = user && state ? { user, state } : null;
  // Older links use offsets in steps of 20. Keep the requested flyer on the page.
  const first = selection ? offset(params.get('p')) : 0;
  return { activity: readActivity(params), selection, first: first - (first % exchangePageSize) };
}

export function writeExchangePage({ selection, first, activity }: ReturnType<typeof readExchangePage>) {
  return {
    aktywnosc: writeActivity(activity),
    uzytkownik: selection?.user,
    status: selection?.state,
    p: selection ? first : undefined,
  };
}

export function isMatch(state: UserFlyerFilter) {
  return state === UserFlyerFilter.TRADE_MATCH || state === UserFlyerFilter.WANT_MATCH;
}

export function requiresLogin(state: UserFlyerFilter) {
  return isMatch(state) || state === UserFlyerFilter.UNMARKED || state === UserFlyerFilter.UNWANTED;
}
