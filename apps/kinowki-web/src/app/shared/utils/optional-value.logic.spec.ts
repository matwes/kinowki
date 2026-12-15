import { optionalValue } from './optional-value';

describe('Optional form values', () => {
  it('omits empty fields and clears existing text and numbers', () => {
    expect(optionalValue('')).toBeUndefined();
    expect(optionalValue(null, null)).toBeUndefined();
    expect(optionalValue('', 'text')).toBeNull();
    expect(optionalValue(null, 501)).toBeNull();
    expect(optionalValue(null, 0)).toBeNull();
    expect(optionalValue(0, 1)).toBe(0);
  });
});
