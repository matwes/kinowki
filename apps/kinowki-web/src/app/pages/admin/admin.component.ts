import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="card wide admin">
      <nav aria-label="Administracja">
        <a routerLink="grupy" routerLinkActive="active" ariaCurrentWhenActive="page">
          <i class="pi pi-database" aria-hidden="true"></i>
          Grupy
        </a>
        <a routerLink="tagi" routerLinkActive="active" ariaCurrentWhenActive="page">
          <i class="pi pi-tag" aria-hidden="true"></i>
          Tagi
        </a>
        <a routerLink="rozmiary" routerLinkActive="active" ariaCurrentWhenActive="page">
          <i class="pi pi-arrow-up-right-and-arrow-down-left-from-center" aria-hidden="true"></i>
          Rozmiary
        </a>
        <a routerLink="kontrola" routerLinkActive="active" ariaCurrentWhenActive="page">
          <i class="pi pi-list-check" aria-hidden="true"></i>
          Kontrola
        </a>
      </nav>
      <div class="overflow-hidden">
        <router-outlet />
      </div>
    </div>
  `,
  styleUrl: './admin.component.sass',
})
export class AdminComponent {}
