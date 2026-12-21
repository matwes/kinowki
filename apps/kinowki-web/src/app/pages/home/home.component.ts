import { DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { DialogService } from '@openng/optimus-ui/dynamicdialog';

import { HomeApiService } from '../../core/api';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/errors/api-error';
import { AuthDialogsService } from '../../layout/auth-dialogs.service';
import { ListErrorComponent, searchText } from '../../shared/list';

import { stats } from './home-content';
import { HomeFeedComponent } from './home-feed.component';
import { HomeFooterComponent } from './home-footer.component';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.sass',
  providers: [DialogService, AuthDialogsService],
  imports: [DecimalPipe, RouterLink, ListErrorComponent, HomeFeedComponent, HomeFooterComponent],
})
export class HomeComponent {
  private readonly router = inject(Router);
  private readonly api = inject(HomeApiService);
  protected readonly dialogs = inject(AuthDialogsService);
  protected readonly loggedIn = inject(SessionService).isLoggedIn;
  protected readonly stats = stats;
  protected readonly home = rxResource({ stream: () => this.api.get() });
  protected readonly errorMessage = apiErrorMessage;

  search(text: string) {
    const query = searchText(text);
    if (query) void this.router.navigate(['/ulotki'], { queryParams: { p: 0, nazwa: query } });
  }
}
