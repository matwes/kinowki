import { UserFlyerStatus } from '@kinowki/shared';

import { statusChange } from './status-change';

describe('Editing a flyer status', () => {
  const { HAVE, TRADE, WANT } = UserFlyerStatus;
  const flyer = { _id: 'flyer' };
  const existing = {
    ...flyer,
    userFlyer: { _id: 'record', user: 'user', status: HAVE, note: 'old' },
  };

  it('creates status zero for a new flyer and ignores an empty selection', () => {
    expect(statusChange(flyer, HAVE, ' note ')).toEqual({ input: { flyer: 'flyer', status: HAVE, note: 'note' } });
    expect(statusChange(flyer, null, 'note')).toBeNull();
  });

  it('skips unchanged entries and sends only the note when clearing it', () => {
    expect(statusChange(existing, HAVE, ' old ')).toBeNull();
    expect(statusChange(existing, HAVE, ' ')).toEqual({ id: 'record', input: { note: null } });
  });

  it('sends the collection choice only for trades and only when changed', () => {
    expect(statusChange(flyer, TRADE, '', false)).toEqual({
      input: { flyer: 'flyer', status: TRADE, inCollection: false },
    });
    expect(statusChange(existing, TRADE, 'old', false)).toEqual({
      id: 'record',
      input: { status: TRADE, note: 'old', inCollection: false },
    });
    const excluded = { ...flyer, userFlyer: { ...existing.userFlyer, status: TRADE, inCollection: false } };
    expect(statusChange(excluded, TRADE, 'old', false)).toBeNull();
    expect(statusChange(excluded, TRADE, 'old', true)).toEqual({ id: 'record', input: { inCollection: true } });
    expect(statusChange(excluded, WANT, 'old', false)).toEqual({ id: 'record', input: { status: WANT, note: 'old' } });
  });

  it('preserves the note on a status change and keeps the record ID out of the body', () => {
    expect(statusChange(existing, WANT, 'old')).toEqual({ id: 'record', input: { status: WANT, note: 'old' } });
  });
});
