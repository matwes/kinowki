import { Pipe, type PipeTransform } from '@angular/core';
import { type FlyerDisplayDto, flyerSizeMap, flyerTypeMap } from '@kinowki/shared';

type FlyerNote = Pick<FlyerDisplayDto, 'kindNote' | 'note' | 'type' | 'size' | 'orientation' | 'tags'>;

@Pipe({ name: 'flyerNote' })
export class FlyerNotePipe implements PipeTransform {
  transform(flyer: FlyerNote, includeTags = true): string {
    const kindNote = flyer.kindNote;
    const note = flyer.note;
    const type = flyer.type && flyer.type !== 1 && flyer.type !== 14 ? flyerTypeMap[flyer.type] : null;
    const size = flyer.size && flyer.size !== 500 ? flyerSizeMap[flyer.size] : null;
    const tags = includeTags ? (flyer.tags?.map((tag) => tag.name) ?? []) : [];
    const orientation = flyer.orientation === 1 ? 'pozioma' : null;

    return [type, size, orientation, kindNote, note, ...tags].filter((item) => item).join(' • ');
  }
}
