import { DestroyRef, Directive, ElementRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { finalize, of, type Subscription, switchMap, timer } from 'rxjs';

import type { ReleaseDto, ReleaseOptionDto } from '@kinowki/shared';
import { ReleaseApiService } from '../../../core/api';
import { apiErrorMessage } from '../../../core/errors/api-error';

@Directive({ selector: '[appNextReleasePage]' })
export class NextReleasePageDirective {
  readonly appNextReleasePage = output<void>();

  constructor() {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) this.appNextReleasePage.emit();
    });
    observer.observe(inject(ElementRef<HTMLElement>).nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}

export function injectReleaseSearch(initial: ReleaseDto[]) {
  const api = inject(ReleaseApiService);
  const destroyRef = inject(DestroyRef);
  const selection = new FormControl(
    initial.map(({ _id }) => _id),
    { nonNullable: true }
  );
  const byId = new Map<string, ReleaseOptionDto>();
  for (const release of initial) {
    byId.set(release._id, { ...release, film: release.film ?? { title: 'Brak filmu' } });
  }
  const options = signal([...byId.values()]);
  const moreAfter = signal<string | null>(null);
  const loading = signal(false);
  const error = signal('');
  let request: Subscription | undefined;
  let title = '';
  let offset = 0;
  let retryAll = false;

  function selected() {
    return selection.value.map((id) => byId.get(id)).filter((option) => option !== undefined);
  }

  function search(value?: string) {
    const next = value?.trim() ?? '';
    if (next === title) return;
    request?.unsubscribe();
    title = next;
    offset = 0;
    moreAfter.set(null);
    error.set('');
    if (!title) return;
    // Unrelated results must not affect the paging marker for the next search.
    const retained = selected();
    byId.clear();
    for (const option of retained) byId.set(option._id, option);
    options.set(retained);
    loadMore(false, true);
  }

  function loadMore(selectAll = false, debounce = false) {
    if (!title || loading()) return;
    loading.set(true);
    error.set('');
    retryAll = selectAll;
    const start = debounce ? timer(300) : of(0);
    request = start
      .pipe(
        switchMap(() => (selectAll ? api.getAllOptions(title, offset) : api.getOptions(title, offset, 50))),
        takeUntilDestroyed(destroyRef),
        finalize(() => loading.set(false))
      )
      .subscribe({
        next: ({ data, totalRecords }) => {
          for (const option of data) {
            byId.delete(option._id);
            byId.set(option._id, option);
          }
          offset += data.length;
          options.set([...byId.values()]);
          moreAfter.set(offset < totalRecords && data.length ? data[data.length - 1]._id : null);
          if (selectAll) {
            const query = title.toLowerCase();
            const matching = options().filter((item) => item.film.title.toLowerCase().includes(query));
            selection.setValue([...new Set([...selection.value, ...matching.map((item) => item._id)])]);
          }
        },
        error: (reason: unknown) => error.set(apiErrorMessage(reason, 'Nie udało się pobrać premier.')),
      });
  }

  return { selection, options, moreAfter, loading, error, search, selected, loadMore, retry: () => loadMore(retryAll) };
}
