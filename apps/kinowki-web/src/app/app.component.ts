import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ToastModule } from '@openng/optimus-ui/toast';

import { injectPageAccess } from './core/auth/session.guard';
import { SessionService } from './core/auth/session.service';
import { SidebarComponent } from './layout';
import { ListErrorComponent } from './shared/list/list-error.component';

@Component({
  selector: 'app-root',
  template: `
    @if (session.ready()) {
      <app-sidebar />
      <div class="content">
        @if (accessible()) {
          <router-outlet />
        }
        <p-toast />
      </div>
    } @else {
      <main class="flex align-items-center justify-content-center h-full text-center">
        @if (session.unavailable()) {
          <app-list-error message="Nie udało się sprawdzić sesji." (retry)="session.retry()" />
        } @else {
          <p role="status">Sprawdzanie sesji…</p>
        }
      </main>
    }
  `,
  styleUrl: './app.component.sass',
  host: { '[style.--flyer-status-background]': "session.colorFlyerTiles() ? null : 'transparent'" },
  providers: [MessageService],
  imports: [ListErrorComponent, RouterOutlet, SidebarComponent, ToastModule],
})
export class AppComponent {
  protected readonly session = inject(SessionService);
  protected readonly accessible = injectPageAccess();
}
