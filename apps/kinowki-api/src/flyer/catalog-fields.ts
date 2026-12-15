export const scanFields = { _id: 1, images: 1, orientation: 1 } as const;

export const flyerSortFields = { kind: 1, type: 1, size: 1, kindNote: 1, note: 1 } as const;

export const catalogFields = { ...scanFields, ...flyerSortFields, releases: 1 } as const;
export const exchangeFields = { ...scanFields, releases: 1, sortDate: 1 } as const;
export const collectionFields = { ...exchangeFields, sortName: 1, filterName: 1 } as const;
export const passportFields = { ...flyerSortFields, _id: 1, orientation: 1, tags: 1, releases: 1 } as const;
export const largeFields = { ...passportFields, images: 1, filterName: 1, revision: 1, highlight: 1 } as const;
