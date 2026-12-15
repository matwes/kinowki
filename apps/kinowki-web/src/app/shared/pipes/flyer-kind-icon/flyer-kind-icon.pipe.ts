import { Pipe, type PipeTransform } from '@angular/core';
import { OpenngIcons } from '@openng/optimus-ui/api';

const flyerKindIcons: Readonly<Partial<Record<number, string>>> = {
  2: OpenngIcons.MAP_MARKER,
  3: OpenngIcons.STAR,
  4: OpenngIcons.PLAY_CIRCLE,
  5: OpenngIcons.TICKET,
  6: OpenngIcons.MEGAPHONE,
  7: OpenngIcons.LOCK,
};

@Pipe({ name: 'flyerKindIcon' })
export class FlyerKindIconPipe implements PipeTransform {
  transform(flyerKind: number): string | null {
    return flyerKindIcons[flyerKind] ?? null;
  }
}
