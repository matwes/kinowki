import { Component } from '@angular/core';

import { ContactLinksComponent } from '../../layout/contact-links.component';
import { sources } from './home-content';

@Component({
  selector: 'app-home-footer',
  templateUrl: './home-footer.component.html',
  styleUrl: './home-footer.component.sass',
  imports: [ContactLinksComponent],
})
export class HomeFooterComponent {
  protected readonly year = new Date().getFullYear();
  protected readonly sources = sources;
}
