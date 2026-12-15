import { Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  template: `
    <div class="title">
      <div class="header">Kin<img class="logo" src="logo.png" alt="logo" />wki</div>
      <div class="subheader">Polskie ulotki filmowe od 1990</div>
    </div>
  `,
  styleUrl: './logo.component.sass',
})
export class LogoComponent {}
