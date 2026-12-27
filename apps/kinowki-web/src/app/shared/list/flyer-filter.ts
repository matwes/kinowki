import { readPreference, savePreference } from '../utils/preferences';
import type { QueryParams } from './list-query';

const key = 'catalog-with-flyers';

export function readFlyerFilter(params: QueryParams): boolean {
  const value = params.get('ulotki');
  return value === '0' || value === '1' ? value === '1' : readPreference(key) === '1';
}

export function saveFlyerFilter(checked: boolean) {
  savePreference(key, checked ? '1' : '0');
}
