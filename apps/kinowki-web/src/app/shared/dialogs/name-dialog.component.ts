import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import type { Observable } from 'rxjs';

import { injectCatalogForm } from './catalog-dialog';
import { CatalogDialogActionsComponent } from './catalog-dialog-actions.component';

interface NameDialogData {
  name?: string;
  save: (input: { name: string }) => Observable<unknown>;
}

@Component({
  selector: 'app-name-dialog',
  imports: [CatalogDialogActionsComponent, IftaLabelModule, InputTextModule, ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="onSave()">
      <div class="formgrid grid m-2">
        <div class="field col-12">
          <p-iftalabel>
            <input pInputText fluid id="name" formControlName="name" maxlength="250" [readOnly]="dialog.saving()" />
            <label for="name">Nazwa</label>
          </p-iftalabel>
        </div>
      </div>
      <app-catalog-dialog-actions [dialog]="dialog" />
    </form>
  `,
})
export class NameDialogComponent {
  readonly dialog = injectCatalogForm<NameDialogData>();
  readonly form = new FormGroup({
    name: new FormControl(this.dialog.data.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(250)],
    }),
  });

  onSave() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.dialog.error.set('Podaj nazwę o długości do 250 znaków.');
      return;
    }
    this.dialog.save(this.dialog.data.save({ name: this.form.controls.name.value.trim() }));
  }
}
