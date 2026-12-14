import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Directive, ElementRef, inject, OnInit, output, signal } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { DatePickerModule } from '@openng/optimus-ui/datepicker';
import { DynamicDialogConfig, DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputNumberModule } from '@openng/optimus-ui/inputnumber';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, of, Subscription, switchMap, timer } from 'rxjs';

import {
  FlyerDto,
  FlyerOrientation,
  ReleaseOptionDto,
  TagDto,
  CreateFlyerDto,
  flyerKinds,
  flyerSizes,
  flyerTypes,
} from '@kinowki/shared';
import { catalogError } from '../../../utils/catalog-error';
import { FlyerService, ReleaseService } from '../../../services';

@Directive({ selector: '[appNextReleasePage]' })
export class NextReleasePageDirective {
  readonly appNextReleasePage = output<void>();

  constructor() {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) this.appNextReleasePage.emit();
    });
    observer.observe(inject(ElementRef).nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}

@Component({
  selector: 'app-flyer-dialog',
  templateUrl: './flyer-dialog.component.html',
  styleUrl: './flyer-dialog.component.sass',
  imports: [
    ButtonModule,
    CheckboxModule,
    CommonModule,
    DatePickerModule,
    IftaLabelModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    NextReleasePageDirective,
    ReactiveFormsModule,
    SelectModule,
  ],
})
export class FlyerDialogComponent implements OnInit {
  private readonly flyerService = inject(FlyerService);
  readonly saving = signal(false);
  readonly error = signal('');
  private readonly ref = inject(DynamicDialogRef);
  private readonly config: DynamicDialogConfig<{
    item?: FlyerDto;
    tags: TagDto[];
  }> = inject(DynamicDialogConfig);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly releaseService = inject(ReleaseService);

  options: {
    flyerKinds: { value: number; label: string }[];
    flyerSizes: { value: number; label: string }[];
    flyerOrientations: { value: number; label: string }[];
    flyerTypes: { value: number; label: string }[];
    tags: TagDto[];
  } = {
    flyerKinds,
    flyerSizes,
    flyerOrientations: [
      { value: FlyerOrientation.PORTRAIT, label: 'Pionowa' },
      { value: FlyerOrientation.LANDSCAPE, label: 'Pozioma' },
      { value: FlyerOrientation.SQUARE, label: 'Kwadratowa' },
    ],
    flyerTypes,
    tags: [],
  };

  private readonly destroyRef = inject(DestroyRef);
  private readonly releaseMap = new Map<string, ReleaseOptionDto>();
  private request?: Subscription;
  private search = '';
  private offset = 0;
  readonly releaseOptions = signal<ReleaseOptionDto[]>([]);
  readonly moreAfter = signal<string | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);

  form = this.fb.group({
    releases: [[] as string[]],
    kind: 1,
    kindNote: undefined as string | undefined,
    type: 1 as number | undefined,
    size: 500 as number | undefined,
    orientation: 0 as FlyerOrientation | undefined,
    tags: [[] as string[]],
    note: undefined as string | undefined,
    images: this.fb.array(
      [] as FormGroup<{
        original: FormControl<string>;
        thumbnail: FormControl<string | undefined>;
      }>[]
    ),
    highlight: undefined as boolean | undefined,
  });

  get releases() {
    return this.form.controls.releases;
  }

  get kind() {
    return this.form.controls.kind;
  }

  get kindNote() {
    return this.form.controls.kindNote;
  }

  get type() {
    return this.form.controls.type;
  }

  get size() {
    return this.form.controls.size;
  }

  get orientation() {
    return this.form.controls.orientation;
  }

  get tags() {
    return this.form.controls.tags;
  }

  get note() {
    return this.form.controls.note;
  }

  get images() {
    return this.form.controls.images;
  }

  get highlight() {
    return this.form.controls.highlight;
  }

  ngOnInit(): void {
    if (this.config.data) {
      this.options.tags = this.config.data.tags ?? [];
      const flyer = this.config.data.item;

      if (flyer) {
        this.releases.setValue(flyer.releases.map((release) => release._id));
        this.kind.setValue(flyer.kind);
        this.kindNote.setValue(flyer.kindNote);
        this.type.setValue(flyer.type);
        this.size.setValue(flyer.size);
        this.orientation.setValue(flyer.orientation);
        this.tags.setValue(flyer.tags.map((tag) => tag._id));
        this.note.setValue(flyer.note);
        this.highlight.setValue(flyer.highlight ?? undefined);

        flyer.images?.forEach((image) => {
          this.images.push(
            this.fb.group({
              original: image.original,
              thumbnail: image.thumbnail,
            })
          );
        });

        for (const release of flyer.releases) {
          this.releaseMap.set(release._id, { ...release, film: release.film ?? { title: 'Brak filmu' } });
        }
        this.releaseOptions.set([...this.releaseMap.values()]);
      }
    }
  }

  searchReleases(value?: string) {
    const title = value?.trim() ?? '';
    if (title === this.search) return;
    this.request?.unsubscribe();
    this.search = title;
    this.offset = 0;
    this.moreAfter.set(null);
    this.failed.set(false);
    if (title) {
      // Only carry selected options across searches, so old results cannot move the next-page marker.
      const selected = new Set(this.releases.value);
      for (const id of this.releaseMap.keys()) {
        if (!selected.has(id)) this.releaseMap.delete(id);
      }
      this.releaseOptions.set([...this.releaseMap.values()]);
      this.loadMore();
    }
  }

  loadMore(selectAll = false) {
    if (!this.search || this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    const start = this.offset === 0 ? timer(300) : of(0);
    this.request = start
      .pipe(
        switchMap(() => this.releaseService.getOptions(this.search, this.offset, selectAll ? undefined : 50)),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: ({ data, totalRecords }) => {
          for (const release of data) {
            this.releaseMap.delete(release._id);
            this.releaseMap.set(release._id, release);
          }
          this.offset += data.length;
          this.releaseOptions.set([...this.releaseMap.values()]);
          this.moreAfter.set(this.offset < totalRecords && data.length ? data[data.length - 1]._id : null);
          if (selectAll) {
            const title = this.search.toLowerCase();
            const matching = this.releaseOptions().filter((item) => item.film.title.toLowerCase().includes(title));
            this.releases.setValue([...new Set([...this.releases.value, ...matching.map((item) => item._id)])]);
          }
        },
        error: () => this.failed.set(true),
      });
  }

  addImage() {
    const link = this.generateFlyerLink();

    this.images.push(
      this.fb.group({
        original: `${link}-Ulotka-1.jpg`,
        thumbnail: `${link}-Ulotka-1th.jpg` as string | undefined,
      })
    );

    this.images.push(
      this.fb.group({
        original: `${link}-Ulotka-2.jpg`,
        thumbnail: `${link}-Ulotka-2th.jpg` as string | undefined,
      })
    );
  }

  private generateFlyerLink(): string {
    let result = '';
    const ids = this.releases.value;

    if (ids.length) {
      const releases = ids.map((id) => this.releaseMap.get(id)).filter((release) => !!release);

      if (releases.length) {
        const oldestDate = releases.reduce((oldest, current) => (current.date < oldest.date ? current : oldest)).date;

        const [year, month] = oldestDate.split('-');

        const titles = releases.map((release) => this.normalizeTitle(release.film.title)).join('-');

        result = `/${year}/${month}/${titles}`;
      }
    }

    return result;
  }

  private normalizeTitle(title: string): string {
    if (!title) {
      return '';
    }

    const charMap: Record<string, string> = {
      ł: 'l',
      Ł: 'L',
      ą: 'a',
      Ą: 'A',
      ę: 'e',
      Ę: 'E',
      ś: 's',
      Ś: 'S',
      ć: 'c',
      Ć: 'C',
      ń: 'n',
      Ń: 'N',
      ó: 'o',
      Ó: 'O',
      ż: 'z',
      Ż: 'Z',
      ź: 'z',
      Ź: 'Z',
    };

    return Array.from(title)
      .map((ch) => charMap[ch] ?? ch)
      .join('')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('-');
  }

  deleteImage(idx: number) {
    this.images.removeAt(idx);
  }

  onCancel() {
    this.ref.close();
  }

  onSave() {
    if (this.saving()) return;
    if (!this.releases.value.length) {
      this.error.set('Wybierz co najmniej jedną premierę.');
      return;
    }
    if (!this.form.valid) {
      this.form.markAllAsTouched();
      return;
    }
    const input = this.getFromForm();
    const item = this.config.data?.item;
    const request = item
      ? this.flyerService.update(item._id, { ...input, _id: item._id })
      : this.flyerService.create(input);
    this.saving.set(true);
    this.error.set('');
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false))
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: (error: unknown) => this.error.set(catalogError(error)),
      });
  }

  addSeparator() {
    this.note.setValue(`${this.note.value} • `);
  }

  private getFromForm(): CreateFlyerDto {
    return {
      releases: this.releases.value,
      kind: this.kind.value,
      kindNote: this.kindNote.value,
      type: this.type.value,
      size: this.size.value,
      orientation: this.orientation.value,
      tags: this.tags.value,
      note: this.note.value,
      images: this.images.controls.map((image) => ({
        original: image.controls.original.value,
        thumbnail: image.controls.thumbnail.value,
      })),
      highlight: this.highlight.value ?? undefined,
    };
  }
}
