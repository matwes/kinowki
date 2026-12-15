import { UserFlyerStatus } from '@kinowki/shared';

const statusClasses: Record<UserFlyerStatus, string> = {
  [UserFlyerStatus.HAVE]: 'status-have',
  [UserFlyerStatus.TRADE]: 'status-trade',
  [UserFlyerStatus.WANT]: 'status-want',
  [UserFlyerStatus.UNWANTED]: 'status-unwanted',
};

export function getClassForStatus(status: UserFlyerStatus | undefined, hover = false) {
  const name = status === undefined ? 'status-unknown' : statusClasses[status];
  return hover ? 'hover ' + name : name;
}
