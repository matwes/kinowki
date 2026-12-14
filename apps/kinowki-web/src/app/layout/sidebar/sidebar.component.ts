import { Component, computed, ElementRef, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { ButtonModule } from '@openng/optimus-ui/button';
import { DrawerModule } from '@openng/optimus-ui/drawer';
import { type MenuItem, MessageService, OpenngIcons } from '@openng/optimus-ui/api';
import { DialogService, type DynamicDialogConfig } from '@openng/optimus-ui/dynamicdialog';
import { MenuModule } from '@openng/optimus-ui/menu';
import { ToastModule } from '@openng/optimus-ui/toast';
import { EMPTY, switchMap } from 'rxjs';

import { AuthService } from '../../services';
import { LoginDialogComponent } from '../login-dialog';
import { LogoComponent } from '../logo';
import { RegisterDialogComponent } from '../register-dialog';
import { ForgotPasswordDialogComponent } from '../forgot-password-dialog';

@UntilDestroy()
@Component({
  selector: 'app-sidebar',
  imports: [ButtonModule, CommonModule, DrawerModule, LogoComponent, MenuModule, RouterModule, ToastModule],
  providers: [DialogService],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.sass',
})
export class SidebarComponent {
  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly messageService = inject(MessageService);
  protected readonly authService = inject(AuthService);

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  pages = computed(() => [
    { label: 'Ulotki', url: '/ulotki', icon: OpenngIcons.TH_LARGE },
    { label: 'Filmy', url: '/filmy', icon: OpenngIcons.VIDEO },
    { label: 'Premiery', url: '/premiery', icon: OpenngIcons.CALENDAR },
    { label: 'Dystrybutorzy', url: '/dystrybutorzy', icon: OpenngIcons.GLOBE },
    { label: 'Wymiana', url: '/wymiana', icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT },
    ...(this.authService.isAdmin()
      ? [
          { label: 'Grupy', url: '/grupy', icon: OpenngIcons.DATABASE },
          { label: 'Tagi', url: '/tagi', icon: OpenngIcons.TAG },
        ]
      : []),
    { label: 'Kontakt', url: '/kontakt', icon: OpenngIcons.INFO_CIRCLE },
  ]);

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

  showDrawer = false;
  facebookUrl = 'https://www.facebook.com/kinowki';
  instagramUrl = 'https://www.instagram.com/kinowki.ulotki';

  openLoginDialog() {
    this.showDrawer = false;

    const dialogOptions: DynamicDialogConfig = {
      modal: true,
      width: '25vw',
      breakpoints: {
        '1400px': '40vw',
        '960px': '75vw',
        '640px': '90vw',
      },
    };

    this.dialogService
      .open(LoginDialogComponent, dialogOptions)
      ?.onClose.pipe(
        untilDestroyed(this),
        switchMap((data) => {
          if (data?.register) {
            return this.dialogService.open(RegisterDialogComponent, dialogOptions)?.onClose ?? EMPTY;
          } else if (data?.forgotPassword) {
            return this.dialogService.open(ForgotPasswordDialogComponent, dialogOptions)?.onClose ?? EMPTY;
          } else {
            return EMPTY;
          }
        })
      )
      .subscribe((data) => {
        if (data?.registered) {
          this.messageService.add({
            severity: 'success',
            summary: 'Utworzono konto',
            detail: 'Na podany e-mail wysłano link aktywacyjny',
            life: 3000,
          });
        } else if (data?.requestedResetPassword) {
          this.messageService.add({
            severity: 'success',
            summary: 'Udało się',
            detail: 'Na podany e-mail wysłano link do zresetowania hasła',
            life: 3000,
          });
        } else if (data?.loggedIn) {
          window.location.reload();
        }
      });
  }

  logout() {
    this.authService
      .logout()
      .pipe(untilDestroyed(this))
      .subscribe({
        next: () => window.location.reload(),
        error: () =>
          this.messageService.add({
            severity: 'error',
            summary: 'Nie udało się wylogować',
            detail: 'Sprawdź połączenie i spróbuj ponownie.',
          }),
      });
  }
}
