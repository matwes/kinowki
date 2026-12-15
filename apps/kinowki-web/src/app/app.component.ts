import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ToastModule } from '@openng/optimus-ui/toast';

import { SidebarComponent } from './layout';

@Component({
  selector: 'app-root',
  template: `
    <app-sidebar />
    <div class="content">
      <router-outlet />
      <p-toast />
    </div>
  `,
  styleUrl: './app.component.sass',
  providers: [MessageService],
  imports: [RouterOutlet, SidebarComponent, ToastModule],
})
export class AppComponent {}
