import { DatePipe } from '@angular/common';
import {
  Component,
  Directive,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  type OnDestroy,
  type OnInit,
  output,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { disabled, form, FormField, type FormValueControl } from '@angular/forms/signals';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { map, of, switchMap, tap, timer } from 'rxjs';

import type { ReleaseDto, ReleaseOptionDto } from '@kinowki/shared';
import { ReleaseApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';

@Directive({ selector: '[appNextReleasePage]' })
class NextReleasePageDirective implements OnInit, OnDestroy {
  readonly appNextReleasePage = output<void>();
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) this.appNextReleasePage.emit();
  });

  ngOnInit() {
    this.observer.observe(this.element.nativeElement);
  }

  ngOnDestroy() {
    this.observer.disconnect();
  }
}

interface Search {
  title: string;
  offset: number;
  selectAll: boolean;
  retained: ReleaseOptionDto[];
}

@Component({
  selector: 'app-release-search',
  templateUrl: './release-search.component.html',
  imports: [DatePipe, FormField, MultiSelectModule, NextReleasePageDirective],
})
export class ReleaseSearchComponent implements FormValueControl<string[]> {
  private readonly api = inject(ReleaseApiService);
  readonly initial = input.required<ReleaseDto[]>();
  readonly value = model<string[]>([]);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly touch = output<void>();
  private readonly locked = computed(() => this.disabled() || this.readonly());
  readonly selection = form(this.value, (field) => disabled(field, { when: this.locked }));

  private readonly query = linkedSignal<Search>(() => ({
    title: '',
    offset: 0,
    selectAll: false,
    retained: this.initial().map((release) => ({ ...release, film: release.film ?? { title: 'Brak filmu' } })),
  }));

  readonly page = rxResource({
    params: () => (this.query().title ? this.query() : undefined),
    stream: ({ params: { title, offset, selectAll, retained } }) => {
      const start = offset === 0 ? timer(300) : of(0);
      return start.pipe(
        switchMap(() => (selectAll ? this.api.getAllOptions(title, offset) : this.api.getOptions(title, offset, 50))),
        map(({ data, totalRecords }) => {
          // A retained option may occur again on this page. Keep the paging marker at the end.
          const pageIds = new Set(data.map(({ _id }) => _id));
          const options = [...retained.filter(({ _id }) => !pageIds.has(_id)), ...data];
          const next = offset + data.length;
          return { options, next, moreAfter: next < totalRecords ? data.at(-1)?._id : undefined };
        }),
        tap(({ options }) => {
          if (!selectAll || this.locked()) return;
          const query = title.toLowerCase();
          const matching = options.filter((item) => item.film.title.toLowerCase().includes(query));
          this.value.update((ids) => [...new Set([...ids, ...matching.map((item) => item._id)])]);
        })
      );
    },
  });
  private readonly result = computed(() => (this.page.hasValue() ? this.page.value() : undefined));
  readonly options = computed(() => this.result()?.options ?? this.query().retained);
  readonly moreAfter = computed(() => this.result()?.moreAfter);
  readonly error = computed(() => {
    const error = this.page.error();
    return error ? apiErrorMessage(error, 'Nie udało się pobrać premier.') : '';
  });
  readonly selected = computed(() => {
    const byId = new Map(this.options().map((option) => [option._id, option]));
    return this.value()
      .map((id) => byId.get(id))
      .filter((option) => option !== undefined);
  });

  search(value?: string) {
    const title = value?.trim() ?? '';
    if (title === this.query().title || this.locked()) return;
    this.query.set({ title, offset: 0, selectAll: false, retained: title ? this.selected() : this.options() });
  }

  loadMore(selectAll = false) {
    const page = this.result();
    if (!page?.moreAfter || this.locked() || this.page.isLoading()) return;
    this.query.set({ title: this.query().title, offset: page.next, retained: page.options, selectAll });
  }
}
