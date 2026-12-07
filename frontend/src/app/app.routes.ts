import { Routes } from '@angular/router';
import { signedInGuard, signedOutGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'title.login',
    canMatch: [signedOutGuard],
    loadComponent: () => import('./features/auth/login.page').then(m => m.LoginPage)
  },
  {
    path: '',
    canMatch: [signedInGuard],
    loadComponent: () => import('./layout/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'directory' },
      {
        path: 'directory',
        title: 'title.directory',
        loadComponent: () => import('./features/directory/directory.page').then(m => m.DirectoryPage)
      },
      {
        path: 'departments',
        title: 'title.departments',
        loadComponent: () => import('./features/departments/departments.page').then(m => m.DepartmentsPage)
      },
      {
        path: 'reports',
        title: 'title.reports',
        loadComponent: () => import('./features/reports/reports.page').then(m => m.ReportsPage)
      },
      {
        path: 'account',
        title: 'title.account',
        loadComponent: () => import('./features/account/account.page').then(m => m.AccountPage)
      }
    ]
  },
  { path: '**', redirectTo: '' }
];
