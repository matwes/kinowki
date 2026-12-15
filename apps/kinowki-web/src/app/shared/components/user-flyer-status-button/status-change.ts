import type { CreateUserFlyerDto, FlyerDisplayDto, UpdateUserFlyerDto, UserFlyerStatus } from '@kinowki/shared';

type StatusChange = { id: string; input: UpdateUserFlyerDto } | { input: CreateUserFlyerDto };

export function statusChange(
  { _id, userFlyer }: Pick<FlyerDisplayDto, '_id' | 'userFlyer'>,
  status: UserFlyerStatus | null,
  text: string
): StatusChange | null {
  if (status === null) return null;
  const note = text.trim();
  if (!userFlyer) return { input: { flyer: _id, status, note } };
  if (userFlyer.status !== status) return { id: userFlyer._id, input: { status, note } };
  if ((userFlyer.note ?? '') === note) return null;
  return { id: userFlyer._id, input: { note } };
}
