import { OpenngIcons } from '@openng/optimus-ui/api';

import { allowed } from '../../core/auth/session.guard';
import type { SessionService } from '../../core/auth/session.service';

export function sidebarPages(session: SessionService) {
  return [
    { label: 'Ulotki', url: '/ulotki', icon: OpenngIcons.TH_LARGE },
    { label: 'Filmy', url: '/filmy', icon: OpenngIcons.VIDEO },
    { label: 'Premiery', url: '/premiery', icon: OpenngIcons.CALENDAR },
    { label: 'Dystrybutorzy', url: '/dystrybutorzy', icon: OpenngIcons.GLOBE },
    ...(allowed(session, 'member') ? [{ label: 'Kolekcja', url: '/kolekcja', icon: OpenngIcons.BOOK }] : []),
    { label: 'Wymiana', url: '/wymiana', icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT },
    ...(allowed(session, 'admin') ? [{ label: 'Admin', url: '/admin', icon: OpenngIcons.SHIELD }] : []),
    { label: 'Kontakt', url: '/kontakt', icon: OpenngIcons.INFO_CIRCLE },
  ];
}
