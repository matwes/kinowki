import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { type MenuItem, MessageService, OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { Drawer } from '@openng/optimus-ui/drawer';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { MenuModule } from '@openng/optimus-ui/menu';
import { finalize } from 'rxjs';

import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { AuthDialogsService } from '../auth-dialogs.service';
import { LogoComponent } from '../logo';
import { sidebarPages } from './sidebar-pages';

@Component({
  selector: 'app-sidebar',
  imports: [ButtonModule, Drawer, LogoComponent, MenuModule, RouterLink, RouterLinkActive],
  providers: [DialogService, AuthDialogsService],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.sass',
})
export class SidebarComponent {
  private readonly router = inject(Router);
  private readonly dialogs = inject(AuthDialogsService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly session = inject(SessionService);
  readonly loggingOut = signal(false);
  readonly pages = computed(() => sidebarPages(this.session.isAdmin()));
  readonly items: MenuItem[] = [
    {
      label: 'Ustawienia',
      icon: OpenngIcons.COG,
      command: () => this.router.navigate(['/ustawienia']),
    },
    {
      label: 'Wyloguj',
      icon: OpenngIcons.SIGN_OUT,
      command: () => this.logout(),
    },
  ];

  readonly showDrawer = signal(false);
  readonly facebookUrl = 'https://www.facebook.com/kinowki';
  readonly instagramUrl = 'https://www.instagram.com/kinowki.ulotki';

  openLoginDialog() {
    this.showDrawer.set(false);

    void this.dialogs.login();
  }

  logout() {
    if (this.loggingOut()) return;
    this.showDrawer.set(false);
    this.loggingOut.set(true);
    this.session
      .logout()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loggingOut.set(false))
      )
      .subscribe({
        error: (error: unknown) =>
          this.messages.add({
            severity: 'error',
            summary: 'Nie udało się wylogować',
            detail: apiErrorMessage(error, 'Sprawdź połączenie i spróbuj ponownie.'),
          }),
      });
  }
}
