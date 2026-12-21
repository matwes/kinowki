import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { type MenuItem, MessageService, OpenngIcons } from '@openng/optimus-ui/api';
import { Drawer } from '@openng/optimus-ui/drawer';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';
import { MenuModule } from '@openng/optimus-ui/menu';
import { finalize } from 'rxjs';

import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { AuthDialogsService } from '../auth-dialogs.service';
import { facebookUrl, instagramUrl } from '../social-links';
import { MastheadComponent } from './masthead.component';
import { sidebarPages } from './sidebar-pages';

@Component({
  selector: 'app-sidebar',
  imports: [Drawer, MastheadComponent, MenuModule, NgTemplateOutlet, RouterLink, RouterLinkActive],
  providers: [DialogService, AuthDialogsService],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.sass',
})
export class SidebarComponent {
  private readonly dialogs = inject(AuthDialogsService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly session = inject(SessionService);
  readonly loggingOut = signal(false);
  readonly pages = computed(() => sidebarPages(this.session));
  readonly items = computed<MenuItem[]>(() => [
    ...this.pages().account,
    { separator: true },
    { label: 'Wyloguj', icon: OpenngIcons.SIGN_OUT, command: () => this.logout() },
  ]);

  readonly showDrawer = signal(false);
  readonly facebookUrl = facebookUrl;
  readonly instagramUrl = instagramUrl;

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
