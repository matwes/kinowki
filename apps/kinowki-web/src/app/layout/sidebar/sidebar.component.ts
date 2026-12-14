import { Component, computed, ElementRef, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { MenuItem, MessageService, PrimeIcons } from 'primeng/api';
import { DialogService, DynamicDialogConfig } from 'primeng/dynamicdialog';
import { MenuModule } from 'primeng/menu';
import { ToastModule } from 'primeng/toast';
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
    { label: 'Ulotki', url: '/ulotki', icon: PrimeIcons.TH_LARGE },
    { label: 'Filmy', url: '/filmy', icon: PrimeIcons.VIDEO },
    { label: 'Premiery', url: '/premiery', icon: PrimeIcons.CALENDAR },
    { label: 'Dystrybutorzy', url: '/dystrybutorzy', icon: PrimeIcons.GLOBE },
    { label: 'Wymiana', url: '/wymiana', icon: PrimeIcons.ARROW_RIGHT_ARROW_LEFT },
    ...(this.authService.isAdmin()
      ? [
          { label: 'Grupy', url: '/grupy', icon: PrimeIcons.DATABASE },
          { label: 'Tagi', url: '/tagi', icon: PrimeIcons.TAG },
        ]
      : []),
    { label: 'Kontakt', url: '/kontakt', icon: PrimeIcons.INFO_CIRCLE },
  ]);

  readonly items: MenuItem[] = [
    {
      label: 'Ustawienia',
      icon: PrimeIcons.COG,
      command: () => this.router.navigate(['/ustawienia']),
    },
    {
      label: 'Wyloguj',
      icon: PrimeIcons.SIGN_OUT,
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
