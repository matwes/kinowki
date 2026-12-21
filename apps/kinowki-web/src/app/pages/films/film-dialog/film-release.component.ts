import { Component, input, output } from '@angular/core';
import { type FieldTree, FormField } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import { DatePickerModule } from '@openng/optimus-ui/datepicker';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { MultiSelectModule } from '@openng/optimus-ui/multiselect';
import { SelectModule } from '@openng/optimus-ui/select';

import { type DistributorDto, releaseTypes } from '@kinowki/shared';
import { OptimusFieldDirective } from '../../../shared/directives/optimus-field.directive';
import type { ReleaseEditorValue } from './film-payload';

@Component({
  selector: 'app-film-release',
  templateUrl: './film-release.component.html',
  host: { style: 'display: contents' },
  imports: [
    ButtonModule,
    CheckboxModule,
    DatePickerModule,
    FormField,
    IftaLabelModule,
    InputTextModule,
    MultiSelectModule,
    OptimusFieldDirective,
    SelectModule,
  ],
})
export class FilmReleaseComponent {
  readonly fields = input.required<FieldTree<ReleaseEditorValue>>();
  readonly index = input.required<number>();
  readonly distributors = input.required<DistributorDto[]>();
  readonly addDistributor = output<void>();
  readonly remove = output<void>();
  readonly releaseTypes = releaseTypes;
}
