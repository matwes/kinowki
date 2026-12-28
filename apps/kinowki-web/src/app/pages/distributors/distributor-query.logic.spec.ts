import { readDistributorQuery, writeDistributorQuery } from './distributor-query';

describe('Distributor filters', () => {
  it('preserves the activity filter alongside search and ignores unknown filters', () => {
    const query = readDistributorQuery(new URLSearchParams('aktywnosc=archive&nazwa=Film&p=10'));
    expect(query).toMatchObject({ name: 'Film', activity: 'archive', first: 10 });
    expect(writeDistributorQuery(query)).toMatchObject({ aktywnosc: 'archive', nazwa: 'Film', p: 10 });
    expect(readDistributorQuery(new URLSearchParams('aktywnosc=other')).activity).toBe('active');
    expect(writeDistributorQuery(readDistributorQuery(new URLSearchParams('aktywnosc=all'))).aktywnosc).toBe('all');
  });

  it('keeps distributor and release pages independent, including for old links', () => {
    const id = 'a'.repeat(24);
    const old = readDistributorQuery(new URLSearchParams('p=20&nazwa=Kino&dystrybutor=' + id));
    expect(old).toEqual({ first: 20, rows: 10, name: 'Kino', activity: 'active', distributor: id, releaseFirst: 0 });
    expect(writeDistributorQuery({ ...old, releaseFirst: 10 })).toEqual({
      p: 20,
      nazwa: 'Kino',
      dystrybutor: id,
      premiery: 10,
      ulotki: '0',
    });
    expect(readDistributorQuery(new URLSearchParams('p=20&premiery=10')).releaseFirst).toBe(0);
  });
});
