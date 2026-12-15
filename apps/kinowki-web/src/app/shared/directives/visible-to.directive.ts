import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';

import { allowed, type Access } from '../../core/auth/session.guard';
import { SessionService } from '../../core/auth/session.service';

@Directive({ selector: '[appVisibleTo]' })
export class VisibleToDirective {
  readonly appVisibleTo = input.required<Access>();

  constructor() {
    const session = inject(SessionService);
    const template = inject(TemplateRef<unknown>);
    const container = inject(ViewContainerRef);
    effect(() => {
      if (allowed(session, this.appVisibleTo())) {
        if (!container.length) container.createEmbeddedView(template);
      } else {
        container.clear();
      }
    });
  }
}
