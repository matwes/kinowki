import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, linkedSignal, type OnDestroy, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  maxLength,
  pattern,
  readonly,
  required,
  validate,
} from '@angular/forms/signals';

import { type ContactDto, contactImageLimit, contactMessageLimit, contactTopics } from '@kinowki/shared';
import { ContactApiService } from '../../core/api/contact-api.service';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { injectSubmission } from '../../shared/dialogs/submission';

function contactError(error: unknown) {
  if (error instanceof HttpErrorResponse && error.status === 413) return 'Zdjęcie jest za duże. Wybierz plik do 5 MB.';
  return apiErrorMessage(error, 'Nie udało się wysłać wiadomości. Spróbuj ponownie.', {
    RATE_LIMITED: 'Przekroczono limit wiadomości. Spróbuj ponownie później lub napisz bezpośrednio na adres e-mail.',
    SERVICE_UNAVAILABLE: 'Nie udało się wysłać wiadomości. Spróbuj ponownie później lub skorzystaj z adresu e-mail.',
  });
}

@Component({
  selector: 'app-contact-form',
  templateUrl: './contact-form.component.html',
  styleUrl: './contact-form.component.sass',
  imports: [FormField, FormRoot],
})
export class ContactFormComponent implements OnDestroy {
  private readonly api = inject(ContactApiService);
  private readonly userEmail = inject(SessionService).userEmail;

  protected readonly topics = contactTopics;
  protected readonly messageLimit = contactMessageLimit;
  protected readonly placeholders: Record<ContactDto['topic'], string> = {
    Pytanie: 'O co chcesz zapytać?',
    'Błąd w katalogu': 'Którego filmu dotyczy zgłoszenie? Co warto poprawić?',
    Pomysł: 'Co możemy ulepszyć w Kinówkach?',
    'Inna sprawa': 'Napisz, w czym możemy pomóc.',
  };
  protected readonly submission = injectSubmission(contactError);
  protected readonly sent = signal(false);
  protected readonly photo = signal<{ file: File; preview: string } | null>(null);
  protected readonly imageError = signal('');
  protected readonly draft = linkedSignal<Required<ContactDto>>(() => ({
    topic: contactTopics[0],
    email: this.userEmail() ?? '',
    message: '',
    url: '',
    website: '',
  }));
  protected readonly form = form(
    this.draft,
    (path) => {
      readonly(path, { when: this.submission.saving });
      required(path.email);
      email(path.email);
      maxLength(path.email, 254);
      required(path.message);
      pattern(path.message, /\S/);
      maxLength(path.message, contactMessageLimit);
      validate(path.url, ({ value }) => {
        const url = value().trim();
        return !url || (url.length <= 2048 && /^https?:\/\//i.test(url) && URL.canParse(url)) ? null : { kind: 'url' };
      });
    },
    { submission: { action: () => this.send() } }
  );

  protected choose(topic: ContactDto['topic']) {
    this.draft.update((value) => ({ ...value, topic, url: topic === 'Błąd w katalogu' ? value.url : '' }));
  }

  protected selectImage(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    this.removeImage();
    if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > contactImageLimit) {
      this.imageError.set('Wybierz zdjęcie JPG lub PNG do 5 MB.');
      return;
    }
    this.photo.set({ file, preview: URL.createObjectURL(file) });
  }

  protected removeImage() {
    const previous = this.photo();
    if (previous) URL.revokeObjectURL(previous.preview);
    this.photo.set(null);
    this.imageError.set('');
  }

  protected invalidImage() {
    this.removeImage();
    this.imageError.set('Nie udało się odczytać zdjęcia. Wybierz inny plik.');
  }

  ngOnDestroy() {
    this.removeImage();
  }

  private async send() {
    if (this.imageError()) return;
    const data = this.draft();
    return this.submission.submit(this.api.send({ ...data, url: data.url.trim() }, this.photo()?.file), () => {
      this.removeImage();
      this.form().reset({ ...data, topic: contactTopics[0], message: '', url: '', website: '' });
      this.sent.set(true);
    });
  }
}
