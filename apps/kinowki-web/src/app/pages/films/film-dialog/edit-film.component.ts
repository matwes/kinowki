import { Component, DestroyRef, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ButtonModule } from '@openng/optimus-ui/button';

import type { FilmSummaryDto } from '@kinowki/shared';
import { FilmDialogService } from './film-dialog.service';

@Component({
  selector: 'app-edit-film',
  imports: [ButtonModule],
  template: `
    <p-button
      icon="pi pi-pencil"
      [ariaLabel]="'Edytuj ' + film().title"
      size="small"
      [rounded]="true"
      [outlined]="true"
      (onClick)="open()" />
  `,
})
export class EditFilmComponent {
  private readonly dialog = inject(FilmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  readonly film = input.required<Pick<FilmSummaryDto, '_id' | 'title'>>();
  readonly saved = output<void>();

  open() {
    this.dialog
      .open(this.film()._id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.saved.emit());
  }
}
