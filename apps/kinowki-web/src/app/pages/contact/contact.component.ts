import { Component } from '@angular/core';

import { ContactLinksComponent } from '../../layout/contact-links.component';
import { ContactFormComponent } from './contact-form.component';

@Component({
  selector: 'app-contact',
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.sass',
  imports: [ContactLinksComponent, ContactFormComponent],
})
export class ContactComponent {
  protected readonly year = new Date().getFullYear();
}
