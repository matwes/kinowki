import { Component, input } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { PasswordModule } from '@openng/optimus-ui/password';

import type { NewPassword } from '../core/auth/new-password-controls';
import { OptimusFieldDirective } from '../shared/directives/optimus-field.directive';

@Component({
  selector: 'app-new-password-fields',
  imports: [IftaLabelModule, PasswordModule, OptimusFieldDirective],
  host: { style: 'display: contents' },
  template: `
    @let group = fields();
    @let password = group.password;
    @let confirmPassword = group.confirmPassword;
    <div class="field col-12">
      <p-iftalabel>
        <p-password
          fluid
          autocomplete="new-password"
          inputId="password"
          [appOptimusField]="password"
          [invalid]="password().invalid() && password().touched()"
          [toggleMask]="true"
          promptLabel="Wprowadź hasło"
          weakLabel="Słabe"
          mediumLabel="Średnie"
          strongLabel="Mocne" />
        <label for="password">Hasło</label>
      </p-iftalabel>
    </div>
    <div class="field col-12">
      <p-iftalabel>
        <p-password
          fluid
          autocomplete="new-password"
          inputId="confirmPassword"
          [appOptimusField]="confirmPassword"
          [invalid]="confirmPassword().invalid() && confirmPassword().touched()"
          [feedback]="false"
          [toggleMask]="true" />
        <label for="confirmPassword">Powtórz hasło</label>
      </p-iftalabel>
    </div>
    @if (password().touched() && password().invalid()) {
      <div class="field col-12 text-center text-red-500">
        @for (error of password().errors(); track error.kind) {
          <div>{{ error.message }}</div>
        }
      </div>
    }
    @if (password().touched() && confirmPassword().touched()) {
      @if (group().getError('passwordsMismatch'); as error) {
        <div class="field col-12 text-center text-red-500">{{ error.message }}</div>
      }
    }
  `,
})
export class NewPasswordFieldsComponent {
  readonly fields = input.required<FieldTree<NewPassword>>();
}
