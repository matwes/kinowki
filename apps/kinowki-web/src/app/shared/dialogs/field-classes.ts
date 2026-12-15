import { provideSignalFormsConfig } from '@angular/forms/signals';

export const fieldClasses = provideSignalFormsConfig({
  classes: {
    'ng-invalid': ({ state }) => state().invalid(),
    'ng-touched': ({ state }) => state().touched(),
    'ng-dirty': ({ state }) => state().dirty(),
  },
});
