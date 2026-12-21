import { OpenngIcons } from '@openng/optimus-ui/api';

import { allowed } from '../../core/auth/session.guard';
import type { SessionService } from '../../core/auth/session.service';

export function sidebarPages(session: SessionService) {
  const member = allowed(session, 'member');
  return {
    groups: [
      {
        title: 'Katalog',
        links: [
          { label: 'Ulotki', url: '/ulotki', icon: OpenngIcons.TH_LARGE },
          { label: 'Filmy', url: '/filmy', icon: OpenngIcons.VIDEO },
          { label: 'Premiery', url: '/premiery', icon: OpenngIcons.CALENDAR },
          { label: 'Dystrybutorzy', url: '/dystrybutorzy', icon: OpenngIcons.GLOBE },
        ],
      },
      {
        title: member ? 'Moje konto' : 'Społeczność',
        links: [
          ...(member ? [{ label: 'Kolekcja', url: '/kolekcja', icon: OpenngIcons.BOOK }] : []),
          { label: 'Wymiana', url: '/wymiana', icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT },
        ],
      },
      { title: '', links: [{ label: 'Kontakt', url: '/kontakt', icon: OpenngIcons.ENVELOPE }] },
    ],
    account: [
      { label: 'Ustawienia', routerLink: '/ustawienia', icon: OpenngIcons.COG },
      ...(allowed(session, 'admin')
        ? [{ label: 'Administracja', routerLink: '/admin', icon: OpenngIcons.SHIELD }]
        : []),
    ],
  };
}
