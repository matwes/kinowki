import { UserFlyerFilter } from '@kinowki/shared';

import { objectId, offset, type QueryParams } from '../../shared/list/list-query';

export const exchangePageSize = 18;

export function readExchangePage(params: QueryParams) {
  const user = objectId(params.get('uzytkownik'));
  const state = Object.values(UserFlyerFilter).find((filter) => filter === params.get('status'));
  const selection = user && state ? { user, state } : null;
  // Older links use offsets in steps of 20. Keep the requested flyer on the page.
  const first = selection ? offset(params.get('p')) : 0;
  return { selection, first: first - (first % exchangePageSize) };
}

export function isMatch(state: UserFlyerFilter) {
  return state === UserFlyerFilter.TRADE_MATCH || state === UserFlyerFilter.WANT_MATCH;
}
