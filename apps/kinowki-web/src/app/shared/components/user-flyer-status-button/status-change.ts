import { type CreateUserFlyerDto, type SmallFlyerDto, type UpdateUserFlyerDto, UserFlyerStatus } from '@kinowki/shared';

export type StatusFlyer = Pick<SmallFlyerDto, '_id' | 'userFlyer'>;
type StatusChange = { id: string; input: UpdateUserFlyerDto } | { input: CreateUserFlyerDto };

export function statusChange(
  { _id, userFlyer }: StatusFlyer,
  status: UserFlyerStatus | null,
  text: string,
  inCollection = true
): StatusChange | null {
  if (status === null) return null;
  const note = text.trim() || null;
  const collectionChanged = status === UserFlyerStatus.TRADE && inCollection !== (userFlyer?.inCollection ?? true);
  const choice = collectionChanged ? { inCollection } : {};
  if (!userFlyer) return { input: { flyer: _id, status, note: note ?? undefined, ...choice } };
  if (userFlyer.status !== status) return { id: userFlyer._id, input: { status, note, ...choice } };
  const noteChanged = (userFlyer.note || null) !== note;
  if (!noteChanged && !collectionChanged) return null;
  return { id: userFlyer._id, input: { ...(noteChanged && { note }), ...choice } };
}
