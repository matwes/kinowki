import { environment } from '../../../environments/environment';

export function apiUrl(resource: string) {
  return `${environment.apiUrl}/${resource}`;
}
