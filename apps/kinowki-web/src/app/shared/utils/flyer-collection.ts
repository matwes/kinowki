import { type PublicFlyerStatusesDto, UserFlyerStatus, type ViewerFlyerStatusDto } from '@kinowki/shared';

export function isInCollection(entry?: ViewerFlyerStatusDto) {
  return (
    entry?.status === UserFlyerStatus.HAVE || (entry?.status === UserFlyerStatus.TRADE && entry.inCollection !== false)
  );
}

export function collectionOwnerCount({ have, trade, tradeOnlyCount = 0 }: PublicFlyerStatusesDto) {
  return have.length + trade.length - tradeOnlyCount;
}
