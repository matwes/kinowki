import { flyerKinds, flyerTypes, parseFlyerSizeFilter, type FlyerQueryDto } from '@kinowki/shared';
import { offset, objectId, searchText, type QueryParams } from '../../shared/list/list-query';

export const flyerSorts = [
  { label: 'Wg dodania', value: 1 },
  { label: 'Wg premiery', value: 2 },
  { label: 'Alfabetycznie', value: 3 },
];

function choice(options: { value: number }[], value: string | null) {
  return options.find((option) => option.value === Number(value))?.value;
}

export function readFlyerQuery(params: QueryParams): FlyerQueryDto {
  return {
    first: offset(params.get('p')),
    rows: 10,
    filterName: searchText(params.get('nazwa')),
    flyerKind: choice(flyerKinds, params.get('obieg')),
    flyerType: choice(flyerTypes, params.get('typ')),
    flyerSize: parseFlyerSizeFilter(params.get('rozmiar')),
    flyerTags: objectId(params.get('tag')),
    sort: choice(flyerSorts, params.get('sort')) ?? 1,
  };
}

export function writeFlyerQuery(query: FlyerQueryDto) {
  return {
    p: query.first,
    nazwa: query.filterName || undefined,
    obieg: query.flyerKind,
    typ: query.flyerType,
    rozmiar: query.flyerSize,
    tag: query.flyerTags,
    sort: query.sort,
  };
}
