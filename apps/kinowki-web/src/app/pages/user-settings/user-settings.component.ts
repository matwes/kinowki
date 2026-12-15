import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { CardModule } from '@openng/optimus-ui/card';
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog';
import { IftaLabelModule } from '@openng/optimus-ui/iftalabel';
import { InputTextModule } from '@openng/optimus-ui/inputtext';
import { merge, take, timer } from 'rxjs';

import { UnmarkedFlyersApiService, UserApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from '../../shared/dialogs/submission';
import { ListErrorComponent } from '../../shared/list/list-error.component';

@Component({
  selector: 'app-user-settings',
  templateUrl: './user-settings.component.html',
  styleUrl: './user-settings.component.sass',
  imports: [
    ButtonModule,
    CardModule,
    ConfirmDialogModule,
    IftaLabelModule,
    InputTextModule,
    ListErrorComponent,
    ReactiveFormsModule,
  ],
  providers: [ConfirmationService],
})
export class UserSettingsComponent {
  private readonly users = inject(UserApiService);
  private readonly session = inject(SessionService);
  private readonly unmarked = inject(UnmarkedFlyersApiService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)]],
    email: [{ value: '', disabled: true }],
    city: ['', Validators.maxLength(50)],
  });

  readonly profileLoaded = signal(false);
  readonly profileError = signal('');
  readonly saved = signal(false);
  readonly profile = injectSubmission((error) => apiErrorMessage(error, 'Nie udało się zapisać ustawień.'));
  readonly total = signal<number | null>(null);
  readonly totalError = signal('');
  readonly bulk = injectSubmission((error) => apiErrorMessage(error, 'Nie udało się oznaczyć ulotek.'));

  constructor() {
    this.loadProfile();
    this.loadTotal();
  }

  loadProfile() {
    this.profileError.set('');
    this.users
      .getMe()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => {
          this.form.reset({ name: data.name, email: data.email, city: data.city ?? '' });
          this.session.updateProfile(data);
          this.profileLoaded.set(true);
        },
        error: (error: unknown) => this.profileError.set(apiErrorMessage(error, 'Nie udało się pobrać ustawień.')),
      });
  }

  save() {
    if (!this.profileLoaded() || !this.form.dirty) return;
    if (this.form.invalid) return this.form.markAllAsTouched();
    const { name, city } = this.form.getRawValue();
    const changes = { name: name.trim(), city: city.trim() };
    this.profile.submit(this.users.updateMe(changes), () => {
      this.session.updateProfile(changes);
      this.form.patchValue(changes);
      this.form.markAsPristine();
      this.saved.set(true);
      merge(this.form.valueChanges, timer(5000))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.saved.set(false));
    });
  }

  loadTotal() {
    this.total.set(null);
    this.totalError.set('');
    this.unmarked
      .getTotal()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ data }) => this.total.set(data),
        error: (error: unknown) => this.totalError.set(apiErrorMessage(error, 'Nie udało się policzyć ulotek.')),
      });
  }

  confirmMarkAllAsWanted() {
    const total = this.total();
    if (!total || this.bulk.saving()) return;

    this.confirmation.confirm({
      header: 'Oznaczyć wszystkie nieoznaczone ulotki?',
      message: `Status ${total} ulotek zostanie zmieniony na „szukam”. Tej operacji nie będzie można cofnąć.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Oznacz wszystkie',
      rejectLabel: 'Anuluj',
      acceptButtonStyleClass: 'p-button-warn',
      accept: () => this.bulk.submit(this.unmarked.markAsWanted(), () => this.loadTotal()),
    });
  }
}
