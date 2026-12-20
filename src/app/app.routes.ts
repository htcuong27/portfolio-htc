import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'about' },
  {
    path: 'about',
    loadComponent: () =>
      import('./pages/about/about.component').then((m) => m.AboutComponent),
    title: 'Overview — Cuong Tan Huynh',
  },
  {
    path: 'resume',
    loadComponent: () =>
      import('./pages/resume/resume.component').then((m) => m.ResumeComponent),
    title: 'Archive & Resume — Cuong Tan Huynh',
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./pages/contact/contact.component').then((m) => m.ContactComponent),
    title: 'Contact — Cuong Tan Huynh',
  },
  {
    path: 'pdf-studio',
    loadComponent: () =>
      import('./pages/pdf-studio/pdf-studio.component').then(
        (m) => m.PdfStudioComponent,
      ),
    title: 'Resume PDF Studio — Cuong Tan Huynh',
  },
  {
    path: '404',
    loadComponent: () =>
      import('./shared/components/not-found/not-found.component').then(
        (m) => m.NotFoundComponent,
      ),
    title: '404 — Cuong Tan Huynh',
  },
  { path: '**', redirectTo: '404' },
];
