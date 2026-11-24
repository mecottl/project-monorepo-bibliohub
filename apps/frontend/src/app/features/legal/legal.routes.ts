import { Routes } from '@angular/router';

const pagina = () => import('./legal.page').then((m) => m.LegalPage);

// Contenido estático: no requieren sesión ni backend.
export const LEGAL_ROUTES: Routes = [
  { path: 'terminos', loadComponent: pagina, data: { documento: 'terminos' } },
  { path: 'privacidad', loadComponent: pagina, data: { documento: 'privacidad' } },
  { path: 'devoluciones', loadComponent: pagina, data: { documento: 'devoluciones' } },
];
