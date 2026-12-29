import { Component, computed, inject, input, linkedSignal, model, output } from '@angular/core';
import { disabled, form, FormField, type FormValueControl } from '@angular/forms/signals';
import { MessageService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import type { ReleaseOptionDto } from '@kinowki/shared';
import { ScanPreviewComponent } from './scan-preview.component';
import { flyerImages, flyerScanName } from './flyer-images';

type ImageDraft = { original: string; thumbnail: string };

@Component({
  selector: 'app-flyer-images',
  templateUrl: './flyer-images.component.html',
  styleUrl: './flyer-images.component.sass',
  host: { '(focusout)': 'touch.emit()' },
  imports: [ScanPreviewComponent, ButtonModule, FormField, IftaLabelModule, InputTextModule],
})
export class FlyerImagesComponent implements FormValueControl<ImageDraft[]> {
  private readonly messages = inject(MessageService);
  readonly releases = input.required<ReleaseOptionDto[]>();
  readonly initial = input.required<ImageDraft[]>();
  readonly scanName = computed(() => (this.releases().length ? flyerScanName(this.releases()) : ''));
  private readonly confirmedPaths = linkedSignal(this.initial);
  readonly value = model<ImageDraft[]>([]);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly touch = output<void>();
  readonly locked = computed(() => this.disabled() || this.readonly());
  readonly images = form(this.value, (path) => disabled(path, { when: this.locked }));

  async copyName(field: HTMLInputElement) {
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      this.messages.add({ severity: 'success', summary: 'Skopiowano nazwę skanu' });
    } catch {
      this.messages.add({ severity: 'warn', summary: 'Skopiuj zaznaczoną nazwę skanu ręcznie.' });
    }
  }

  // Never probe partially typed paths. A missing file may be cached by the CDN.
  canPreview(image: ImageDraft) {
    return (
      !image.original ||
      image.original === 'blank' ||
      this.confirmedPaths().some(
        ({ original, thumbnail }) => original === image.original && thumbnail === image.thumbnail
      )
    );
  }

  check(...images: ImageDraft[]) {
    this.confirmedPaths.update((checked) => [...checked, ...images]);
  }

  addImage() {
    if (this.locked()) return;
    const added = flyerImages(this.releases());
    if (this.scanName()) this.check(...added);
    this.value.update((images) => [...images, ...added]);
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
