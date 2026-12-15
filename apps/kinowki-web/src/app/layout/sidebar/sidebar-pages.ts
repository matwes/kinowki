import { OpenngIcons } from '@openng/optimus-ui/api';

export function sidebarPages(admin: boolean) {
  return [
    { label: 'Ulotki', url: '/ulotki', icon: OpenngIcons.TH_LARGE },
    { label: 'Filmy', url: '/filmy', icon: OpenngIcons.VIDEO },
    { label: 'Premiery', url: '/premiery', icon: OpenngIcons.CALENDAR },
    { label: 'Dystrybutorzy', url: '/dystrybutorzy', icon: OpenngIcons.GLOBE },
    ...(admin ? [{ label: 'Kolekcja', url: '/kolekcja', icon: OpenngIcons.BOOK }] : []),
    { label: 'Wymiana', url: '/wymiana', icon: OpenngIcons.ARROW_RIGHT_ARROW_LEFT },
    ...(admin ? [{ label: 'Admin', url: '/admin', icon: OpenngIcons.SHIELD }] : []),
    { label: 'Kontakt', url: '/kontakt', icon: OpenngIcons.INFO_CIRCLE },
  ];
}
