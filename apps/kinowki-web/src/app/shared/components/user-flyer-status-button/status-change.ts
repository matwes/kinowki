import type { CreateUserFlyerDto, FlyerDisplayDto, UpdateUserFlyerDto, UserFlyerStatus } from '@kinowki/shared';

export type StatusFlyer = Pick<FlyerDisplayDto, '_id' | 'userFlyer'>;
type StatusChange = { id: string; input: UpdateUserFlyerDto } | { input: CreateUserFlyerDto };

export function statusChange(
  { _id, userFlyer }: StatusFlyer,
  status: UserFlyerStatus | null,
  text?: string
): StatusChange | null {
  if (status === null) return null;
  // A quick change leaves the note untouched, even if it changed in another tab.
  if (text === undefined) {
    if (!userFlyer) return { input: { flyer: _id, status } };
    return userFlyer.status === status ? null : { id: userFlyer._id, input: { status } };
  }
  const note = text.trim() || null;
  if (!userFlyer) return { input: { flyer: _id, status, note: note ?? undefined } };
  if (userFlyer.status !== status) return { id: userFlyer._id, input: { status, note } };
  if ((userFlyer.note || null) === note) return null;
  return { id: userFlyer._id, input: { note } };
}
