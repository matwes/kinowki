import { readDistributorQuery, writeDistributorQuery } from './distributor-query';

describe('Distributor filters', () => {
  it('keeps distributor and release pages independent, including for old links', () => {
    const id = 'a'.repeat(24);
    const old = readDistributorQuery(new URLSearchParams('p=20&nazwa=Kino&dystrybutor=' + id));
    expect(old).toEqual({ first: 20, rows: 10, name: 'Kino', distributor: id, releaseFirst: 0 });
    expect(writeDistributorQuery({ ...old, releaseFirst: 10 })).toEqual({
      p: 20,
      nazwa: 'Kino',
      dystrybutor: id,
      premiery: 10,
    });
    expect(readDistributorQuery(new URLSearchParams('p=20&premiery=10')).releaseFirst).toBe(0);
  });
});
