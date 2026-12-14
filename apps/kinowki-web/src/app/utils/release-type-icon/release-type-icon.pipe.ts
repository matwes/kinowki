import { Pipe, type PipeTransform } from '@angular/core';
import { OpenngIcons } from '@openng/optimus-ui/api';

const releaseTypeIcons: Readonly<Partial<Record<number, string>>> = {
  1: OpenngIcons.VIDEO,
  2: OpenngIcons.STAR,
  3: OpenngIcons.PLAY_CIRCLE,
  4: OpenngIcons.UNDO,
  5: OpenngIcons.MAP_MARKER,
  6: OpenngIcons.TIMES,
};

@Pipe({ name: 'releaseTypeIcon' })
export class ReleaseTypeIconPipe implements PipeTransform {
  transform(releaseType: number): string | null {
    return releaseTypeIcons[releaseType] ?? null;
  }
}
