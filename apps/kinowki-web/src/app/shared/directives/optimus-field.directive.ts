import { computed, Directive, effect, inject, input, untracked } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { Field } from '@angular/forms/signals';

// These Optimus controls expose numeric min/max and a string pattern. Angular's
// FormField also binds Date/string limits and RegExp[], so bridge only the CVA.
@Directive({
  selector:
    'p-password[appOptimusField],p-select[appOptimusField],p-datepicker[appOptimusField],p-inputNumber[appOptimusField]',
  host: {
    '[class.ng-invalid]': 'state().invalid()',
    '[class.ng-touched]': 'state().touched()',
    '[class.ng-dirty]': 'state().dirty()',
  },
})
export class OptimusFieldDirective<T> {
  private readonly accessor = inject(NG_VALUE_ACCESSOR, { self: true })[0];
  readonly appOptimusField = input.required<Field<T>>();
  protected readonly state = computed(() => this.appOptimusField()());
  private readonly locked = computed(() => this.state().disabled() || this.state().readonly());

  constructor() {
    // Avoid writing a control's own edits back into it, which can reset the caret.
    let displayed: T | undefined;
    this.accessor.registerOnChange((value: T) => {
      if (this.locked()) return;
      displayed = value;
      this.state().controlValue.set(value);
    });
    this.accessor.registerOnTouched(() => this.state().markAsTouched());
    effect(() => {
      const value = this.state().controlValue();
      if (Object.is(displayed, value)) return;
      displayed = value;
      untracked(() => this.accessor.writeValue(value));
    });
    effect(() => {
      const disabled = this.locked();
      untracked(() => this.accessor.setDisabledState?.(disabled));
    });
  }
}
