import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Directive, ElementRef, inject, OnInit, output, signal } from '@angular/core';
import { FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { IftaLabelModule } from 'primeng/iftalabel';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, of, Subscription, switchMap, timer } from 'rxjs';

import {
  FlyerDto,
  FlyerOrientation,
  ReleaseOptionDto,
  TagDto,
  UpdateFlyerDto,
  flyerKinds,
  flyerSizeMap,
  flyerSizes,
  flyerTypeMap,
  flyerTypes,
  releaseTypeMap,
} from '@kinowki/shared';
import { ReleaseService } from '../../../services';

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
  private readonly ref = inject(DynamicDialogRef);
  private readonly config: DynamicDialogConfig<{
    item: FlyerDto;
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
    sortName: '',
    sortDate: '',
    filterName: '',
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

  get sortName() {
    return this.form.controls.sortName;
  }

  get sortDate() {
    return this.form.controls.sortDate;
  }

  get filterName() {
    return this.form.controls.filterName;
  }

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
        this.sortDate.setValue(flyer.sortDate);
        this.sortName.setValue(flyer.sortName);
        this.filterName.setValue(flyer.filterName);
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

  refresh() {
    this.sortDate.setValue(this.generateSortDate());
    this.sortName.setValue(this.generateSortName());
    this.filterName.setValue(this.generateFilterName());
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

  private generateFilterName(): string {
    return [
      ...this.releases.value
        .map((releaseId) => this.releaseMap.get(releaseId))
        .filter((release) => !!release)
        .flatMap((release) => [release.film?.title, release.film?.originalTitle, release.note]),
      this.kindNote.value,
      this.note.value,
    ]
      .filter(Boolean)
      .join(';');
  }

  private generateSortName(): string {
    const releases = this.releases.value
      .map((releaseId) => this.releaseMap.get(releaseId))
      .filter((release) => !!release);

    if (!releases.length) {
      return '';
    }

    const oldestRelease = releases.reduce((oldest, current) => (current.date < oldest.date ? current : oldest));
    const size = this.size.value;
    const type = this.type.value;
    const kindNote = this.kindNote.value;
    const note = this.note.value;
    const orientation = this.orientation.value;

    let name = `${releases.map((release) => release.film.title).join(' | ')}`;

    const tags = [
      ...(oldestRelease.releaseType !== 1 && oldestRelease.releaseType !== 5
        ? [releaseTypeMap[oldestRelease.releaseType]]
        : []),
      ...(oldestRelease.note ? [oldestRelease.note] : []),
      ...(!size || size === 500 ? [] : [flyerSizeMap[size]]),
      ...(orientation === 1 ? ['pozioma'] : []),
      ...(!type || type === 1 || type === 14 ? [] : [flyerTypeMap[type]]),
      ...(kindNote ? [kindNote] : []),
      ...(note ? [note] : []),
    ];

    if (tags.length) {
      name += ` [${tags.join('] [')}]`;
    }

    return name;
  }

  private generateSortDate(): string {
    const ids = this.releases.value;

    if (ids.length) {
      const releases = ids.map((id) => this.releaseMap.get(id)).filter((release) => !!release);

      if (releases.length) {
        const oldestRelease = releases.reduce((oldest, current) => (current.date < oldest.date ? current : oldest));
        return oldestRelease.date;
      }
    }

    return '';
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

  deleteRelease(idx: number) {
    this.images.removeAt(idx);
  }

  onCancel() {
    this.ref.close();
  }

  onSave() {
    if (this.form.valid) {
      this.ref.close(this.getFromForm());
    } else {
      this.form.markAllAsTouched();
    }
  }

  addSeparator() {
    this.note.setValue(`${this.note.value} • `);
  }

  private getFromForm(): Partial<UpdateFlyerDto> {
    return {
      sortDate: this.sortDate.value,
      sortName: this.sortName.value,
      filterName: this.filterName.value,
      releases: [...this.releases.value].sort((a, b) => {
        const releaseA = this.releaseMap.get(a);
        const releaseB = this.releaseMap.get(b);

        if (!releaseA || !releaseB) {
          return 0;
        }

        if (releaseA.date !== releaseB.date) {
          return releaseA.date.localeCompare(releaseB.date);
        }

        return releaseA.film.title.localeCompare(releaseB.film.title);
      }),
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
