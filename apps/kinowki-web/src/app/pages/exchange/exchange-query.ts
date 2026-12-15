import { UserFlyerFilter } from '@kinowki/shared';

import { objectId, offset, type QueryParams } from '../../shared/list/list-query';

export function readExchangePage(params: QueryParams) {
  const user = objectId(params.get('uzytkownik'));
  const state = Object.values(UserFlyerFilter).find((filter) => filter === params.get('status'));
  const selection = user && state ? { user, state } : null;
  return { selection, first: selection ? offset(params.get('p')) : 0 };
}

export function isMatch(state: UserFlyerFilter) {
  return state === UserFlyerFilter.TRADE_MATCH || state === UserFlyerFilter.WANT_MATCH;
}
