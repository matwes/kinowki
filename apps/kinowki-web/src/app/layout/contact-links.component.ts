import { Component, inject, input } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';

import { socialLinks } from './social-links';

@Component({
  selector: 'app-contact-links',
  host: { '[class.compact]': 'compact()' },
  templateUrl: './contact-links.component.html',
  styleUrl: './contact-links.component.sass',
})
export class ContactLinksComponent {
  private readonly messages = inject(MessageService);
  readonly compact = input(false);
  protected readonly email = 'mateusz.jan.wesolowski@gmail.com';
  protected readonly socials = socialLinks;

  async copy() {
    try {
      await navigator.clipboard.writeText(this.email);
      this.messages.add({ severity: 'success', summary: 'Skopiowano adres e-mail' });
    } catch {
      this.messages.add({ severity: 'warn', summary: 'Zaznacz i skopiuj adres e-mail ręcznie.' });
    }
  }
}
