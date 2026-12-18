import { Component, computed, inject, linkedSignal, type OnDestroy } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { disabled, form, FormField, FormRoot, maxLength, pattern, readonly, required } from '@angular/forms/signals';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CardModule } from '@openng/optimus-ui/card';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { ToggleSwitchModule } from '@openng/optimus-ui/toggleswitch';
import { map, tap } from 'rxjs';

import { UserApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { fieldClasses } from '../../shared/dialogs/field-classes';
import { injectSubmission } from '../../shared/dialogs/submission';
import { ListErrorComponent } from '../../shared/list/list-error.component';
import { optionalValue } from '../../shared/utils/optional-value';
import { UnmarkedFlyersComponent } from './unmarked-flyers.component';

@Component({
  selector: 'app-user-settings',
  templateUrl: './user-settings.component.html',
  styleUrl: './user-settings.component.sass',
  providers: [fieldClasses],
  imports: [
    ButtonModule,
    CardModule,
    FormField,
    FormRoot,
    IftaLabelModule,
    InputTextModule,
    ListErrorComponent,
    ToggleSwitchModule,
    UnmarkedFlyersComponent,
  ],
})
export class UserSettingsComponent implements OnDestroy {
  private readonly users = inject(UserApiService);
  private readonly session = inject(SessionService);
  private savedTimer?: ReturnType<typeof setTimeout>;

  readonly settings = rxResource({
    stream: () =>
      this.users.getMe().pipe(
        map(({ data }) => data),
        tap((data) => this.session.updateProfile(data))
      ),
  });
  readonly profile = injectSubmission((error) => apiErrorMessage(error, 'Nie udało się zapisać ustawień.'));
  readonly profileError = computed(() => {
    const error = this.settings.error();
    return error && apiErrorMessage(error, 'Nie udało się pobrać ustawień.');
  });

  private readonly draft = linkedSignal(() => {
    const user = this.settings.hasValue() ? this.settings.value() : undefined;
    return {
      name: user?.name ?? '',
      email: user?.email ?? '',
      city: user?.city ?? '',
      colorFlyerTiles: user?.colorFlyerTiles ?? true,
    };
  });
  readonly form = form(
    this.draft,
    (path) => {
      readonly(path, { when: () => !this.settings.hasValue() || this.profile.saving() });
      disabled(path.email);
      required(path.name);
      pattern(path.name, /\S/);
      maxLength(path.name, 50);
      maxLength(path.city, 50);
    },
    { submission: { action: () => this.save() } }
  );
  readonly saved = linkedSignal({ source: () => this.form().dirty(), computation: () => false });

  ngOnDestroy() {
    clearTimeout(this.savedTimer);
  }

  private async save() {
    if (!this.settings.hasValue() || !this.form().dirty()) return;
    const { name, email, city, colorFlyerTiles } = this.draft();
    const changes = {
      name: name.trim(),
      city: optionalValue(city.trim(), this.settings.value().city),
      colorFlyerTiles,
    };
    await this.profile.submit(this.users.updateMe(changes), () => {
      this.settings.set({ ...changes, email });
      this.session.updateProfile(changes);
      this.form().reset({ ...changes, city: changes.city ?? '', email });
      this.saved.set(true);
      clearTimeout(this.savedTimer);
      this.savedTimer = setTimeout(() => this.saved.set(false), 5000);
    });
  }
}
