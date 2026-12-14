import {
  AfterViewInit,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  output,
  Renderer2,
  signal,
  ViewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { OpenngIcons } from '@openng/optimus-ui/api';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ConnectedOverlayScrollHandler } from '@openng/optimus-ui/dom';
import { Popover, PopoverModule } from '@openng/optimus-ui/popover';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import { TextareaModule } from '@openng/optimus-ui/textarea';
import { TooltipModule } from '@openng/optimus-ui/tooltip';

import { type FlyerDisplayDto, type SavedFlyerStatusDto, UserFlyerStatus } from '@kinowki/shared';
import { UserFlyerService } from '../../services';
import { getClassForStatus } from '../user-status-color';

@UntilDestroy()
@Component({
  selector: 'app-user-flyer-status-button',
  templateUrl: './user-flyer-status-button.component.html',
  styleUrl: './user-flyer-status-button.component.sass',
  imports: [ButtonModule, PopoverModule, ReactiveFormsModule, SelectButtonModule, TextareaModule, TooltipModule],
})
export class UserFlyerStatusButtonComponent implements AfterViewInit {
  private readonly el = inject(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly userFlyerService = inject(UserFlyerService);

  @ViewChild('popover', { static: true }) popover?: Popover;

  readonly flyer = input.required<FlyerDisplayDto>();
  readonly small = input(false);
  readonly statusChanged = output<SavedFlyerStatusDto>();

  readonly form = this.fb.group({
    status: null as null | UserFlyerStatus,
    note: '',
  });

  readonly buttonIcon = signal(OpenngIcons.PLUS);
  readonly buttonClass = signal('');

  readonly userFlyerStatuses = [
    {
      icon: this.getIconForStatus(UserFlyerStatus.HAVE),
      value: UserFlyerStatus.HAVE,
      tooltip: 'Mam w kolekcji',
    },
    {
      icon: this.getIconForStatus(UserFlyerStatus.TRADE),
      value: UserFlyerStatus.TRADE,
      tooltip: 'Mam na wymianę',
    },
    {
      icon: this.getIconForStatus(UserFlyerStatus.WANT),
      value: UserFlyerStatus.WANT,
      tooltip: 'Szukam',
    },
    {
      icon: this.getIconForStatus(UserFlyerStatus.UNWANTED),
      value: UserFlyerStatus.UNWANTED,
      tooltip: 'Nie jestem zainteresowany',
    },
  ];

  constructor() {
    effect(() => this.fillForm(this.flyer()));
  }

  ngAfterViewInit(): void {
    const popover = this.popover;
    if (popover) {
      popover.bindScrollListener = () => {
        if (!popover.scrollHandler) {
          popover.scrollHandler = new ConnectedOverlayScrollHandler(popover.target, () => popover.align());
        }
        popover.scrollHandler.bindScrollListener();
      };

      popover.onShow
        .asObservable()
        .pipe(untilDestroyed(this))
        .subscribe(() => this.renderer.addClass(this.el.nativeElement, 'visible'));

      popover.onHide
        .asObservable()
        .pipe(untilDestroyed(this))
        .subscribe(() => {
          this.renderer.removeClass(this.el.nativeElement, 'visible');
          this.fillForm(this.flyer());
        });
    }
  }

  save() {
    const flyer = this.flyer();
    const previous = flyer.userFlyer;
    const { status, note: input } = this.form.getRawValue();
    const note = input.trim();
    if (status === null || (previous?.status === status && (previous.note ?? '') === note)) {
      this.popover?.hide();
      return;
    }

    const request = previous
      ? this.userFlyerService.update(previous._id, previous.status === status ? { note } : { status, note })
      : this.userFlyerService.create({
          flyer: flyer._id,
          status,
          note,
        });

    request.pipe(untilDestroyed(this)).subscribe((saved) => {
      this.statusChanged.emit(saved);
      this.updateButton(saved.data.status);
      this.popover?.hide();
    });
  }

  private fillForm({ userFlyer }: FlyerDisplayDto) {
    this.form.reset({ status: userFlyer?.status ?? null, note: userFlyer?.note ?? '' });
    this.updateButton(userFlyer?.status);
  }

  private updateButton(status?: UserFlyerStatus) {
    this.buttonClass.set(getClassForStatus(status, true));
    this.buttonIcon.set(this.getIconForStatus(status));
  }

  private getIconForStatus(status?: UserFlyerStatus) {
    switch (status) {
      case UserFlyerStatus.HAVE:
        return OpenngIcons.CHECK;
      case UserFlyerStatus.TRADE:
        return OpenngIcons.ARROW_RIGHT_ARROW_LEFT;
      case UserFlyerStatus.WANT:
        return OpenngIcons.SEARCH;
      case UserFlyerStatus.UNWANTED:
        return OpenngIcons.BAN;
      default:
        return OpenngIcons.PLUS;
    }
  }
}
