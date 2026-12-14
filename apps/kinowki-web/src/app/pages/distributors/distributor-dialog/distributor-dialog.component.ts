import { Component, inject, OnInit } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DynamicDialogConfig, DynamicDialogRef } from '@openng/optimus-ui/dynamicdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';

import type { CreateDistributorDto, DistributorDto } from '@kinowki/shared';

@Component({
  selector: 'app-distributor-dialog',
  templateUrl: './distributor-dialog.component.html',
  imports: [ButtonModule, IftaLabelModule, InputTextModule, ReactiveFormsModule],
})
export class DistributorDialogComponent implements OnInit {
  private readonly ref = inject(DynamicDialogRef);
  private readonly config: DynamicDialogConfig<{ item?: DistributorDto }> = inject(DynamicDialogConfig);
  private readonly fb = inject(NonNullableFormBuilder);

  form = this.fb.group({
    name: ['', Validators.required],
  });

  get name() {
    return this.form.controls.name;
  }

  ngOnInit(): void {
    const item = this.config.data?.item;
    if (item) this.name.setValue(item.name);
  }

  onCancel() {
    this.ref.close();
  }

  onSave() {
    if (this.form.valid) {
      this.ref.close(this.form.getRawValue() satisfies CreateDistributorDto);
    } else {
      this.form.markAllAsTouched();
    }
  }
}
