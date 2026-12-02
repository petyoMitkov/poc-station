import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'PoC Station',
    loadComponent: () =>
      import('./home/home').then((component) => component.Home),
  },
  {
    path: 'reorder-table-entries',
    loadComponent: () =>
      import('./features/reorder-table/layout/reorder-table-layout').then(
        (component) => component.ReorderTableLayout,
      ),
    children: [
      {
        path: '',
        title: 'Option 1 · Reorder table entries',
        loadComponent: () =>
          import('./features/reorder-table/pages/option-one/option-one').then(
            (component) => component.OptionOne,
          ),
      },
      {
        path: 'option-2',
        title: 'Option 2 · Set table position',
        loadComponent: () =>
          import('./features/reorder-table/pages/option-two/option-two').then(
            (component) => component.OptionTwo,
          ),
      },
      {
        path: 'option-3',
        title: 'Option 3 · Drag to reorder',
        loadComponent: () =>
          import('./features/reorder-table/pages/option-three/option-three').then(
            (component) => component.OptionThree,
          ),
      },
      {
        path: 'option-3-1',
        title: 'Option 3.1 · Drag with search, sorting & ordering mode toggle',
        loadComponent: () =>
          import(
            './features/reorder-table/pages/option-three-1/option-three-1'
          ).then((component) => component.OptionThree1),
      },
      {
        path: 'option-4',
        title: 'Option 4 · Quick move',
        loadComponent: () =>
          import('./features/reorder-table/pages/option-four/option-four').then(
            (component) => component.OptionFour,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
