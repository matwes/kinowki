import { UserFlyerStatus } from '@kinowki/shared';

import { statusChange } from './status-change';

describe('Editing a flyer status', () => {
  const { HAVE, WANT } = UserFlyerStatus;
  const flyer = { _id: 'flyer' };
  const existing = {
    ...flyer,
    userFlyer: { _id: 'record', user: 'user', flyer: flyer._id, status: HAVE, note: 'old', flyerName: 'Film' },
  };

  it('creates status zero for a new flyer and ignores an empty selection', () => {
    expect(statusChange(flyer, HAVE, ' note ')).toEqual({ input: { flyer: 'flyer', status: HAVE, note: 'note' } });
    expect(statusChange(flyer, null, 'note')).toBeNull();
  });

  it('sends only the selected status in quick mode and ignores a repeated selection', () => {
    expect(statusChange(flyer, HAVE)).toEqual({ input: { flyer: 'flyer', status: HAVE } });
    expect(statusChange(existing, WANT)).toEqual({ id: 'record', input: { status: WANT } });
    expect(statusChange(existing, HAVE)).toBeNull();
  });

  it('skips unchanged entries and sends only the note when clearing it', () => {
    expect(statusChange(existing, HAVE, ' old ')).toBeNull();
    expect(statusChange(existing, HAVE, ' ')).toEqual({ id: 'record', input: { note: null } });
  });

  it('preserves the note on a status change and keeps the record ID out of the body', () => {
    expect(statusChange(existing, WANT, 'old')).toEqual({ id: 'record', input: { status: WANT, note: 'old' } });
  });
});
