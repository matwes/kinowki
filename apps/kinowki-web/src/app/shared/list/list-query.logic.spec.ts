import { objectId, offset, readNamedQuery, validFirst } from './list-query';

describe('List paging', () => {
  it('keeps an existing offset and moves to the last available page after deletion', () => {
    const query = { first: 20, rows: 10 };
    expect(validFirst(query, 21)).toBe(20);
    expect(validFirst(query, 20)).toBe(10);
    expect(validFirst(query, 0)).toBe(0);
  });

  it('rejects invalid offsets and IDs before sending the request', () => {
    expect(offset('1000000')).toBe(1_000_000);
    for (const value of ['-2', '1.5', 'not-a-number', '1000001']) expect(offset(value)).toBe(0);
    expect(objectId('z'.repeat(24))).toBeUndefined();
    expect(readNamedQuery(new URLSearchParams('nazwa=%20%20&p=-20'))).toEqual({ first: 0, rows: 10 });
  });
});
