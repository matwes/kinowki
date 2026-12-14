import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MessageService } from '@openng/optimus-ui/api';
import { ToastModule } from '@openng/optimus-ui/toast';

import { SidebarComponent } from './layout';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.sass',
  providers: [MessageService],
  imports: [RouterModule, SidebarComponent, ToastModule],
})
export class AppComponent {}
