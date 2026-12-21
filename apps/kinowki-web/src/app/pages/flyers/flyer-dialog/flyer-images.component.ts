import { Component, computed, input, model, output } from '@angular/core';
import { disabled, form, FormField, type FormValueControl } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import type { ReleaseOptionDto } from '@kinowki/shared';
import { ScanPreviewComponent } from './scan-preview.component';
import { flyerImages } from './flyer-images';

type ImageDraft = { original: string; thumbnail: string };

@Component({
  selector: 'app-flyer-images',
  templateUrl: './flyer-images.component.html',
  styleUrl: './flyer-images.component.sass',
  host: { '(focusout)': 'touch.emit()' },
  imports: [ScanPreviewComponent, ButtonModule, FormField, IftaLabelModule, InputTextModule],
})
export class FlyerImagesComponent implements FormValueControl<ImageDraft[]> {
  readonly releases = input.required<ReleaseOptionDto[]>();
  readonly value = model<ImageDraft[]>([]);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly touch = output<void>();
  readonly locked = computed(() => this.disabled() || this.readonly());
  readonly images = form(this.value, (path) => disabled(path, { when: this.locked }));

  addImage() {
    if (this.locked()) return;
    this.value.update((images) => [...images, ...flyerImages(this.releases())]);
  }

  moveImage(index: number, step: -1 | 1) {
    const next = index + step;
    if (this.locked() || next < 0 || next >= this.value().length) return;
    const images = [...this.value()];
    [images[index], images[next]] = [images[next], images[index]];
    this.value.set(images);
  }

  removeImage(index: number) {
    if (this.locked()) return;
    this.value.update((images) => images.filter((_, i) => i !== index));
  }
}
