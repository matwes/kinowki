import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';

@Directive({
  selector: 'dialog[appPassportDialog]',
  host: {
    '(window:popstate)': 'dialog.close()',
    '(close)': 'restoreHistory()',
    '(click)': 'dismissBackdrop($event)',
  },
})
export class PassportDialogDirective {
  protected readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;

  constructor() {
    afterNextRender(() => {
      this.dialog.showModal();
      // Keep Back on the current list, including its filters and scroll position.
      history.pushState({ ...history.state, passport: true }, '');
    });
  }

  protected restoreHistory() {
    if (history.state?.passport) history.back();
  }

  protected dismissBackdrop(event: MouseEvent) {
    if (event.target === this.dialog) this.dialog.close();
  }
}
