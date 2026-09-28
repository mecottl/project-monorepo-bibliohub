import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/auth.guard';
import { clienteMatch } from '@core/auth/cliente.match';

export const TIENDA_ROUTES: Routes = [
  {
    path: 'categorias',
    loadComponent: () => import('./pages/libros/libros.page').then((m) => m.LibrosPage),
  },
  { path: 'inicio', loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage) },
  {
    path: 'libro/:id',
    loadComponent: () =>
      import('./pages/libro-detalle/libro-detalle.page').then((m) => m.LibroDetallePage),
  },
  {
    path: 'lista-deseos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/lista-deseos/lista-deseos.page').then((m) => m.ListaDeseosPage),
  },
  {
    path: 'carrito',
    canMatch: [clienteMatch],
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/carrito-checkout/carrito-checkout.page').then((m) => m.CarritoCheckoutPage),
  },
  {
    path: 'carrito',
    loadComponent: () =>
      import('./pages/checkout-invitado/checkout-invitado.page').then(
        (m) => m.CheckoutInvitadoPage,
      ),
  },
  {
    path: 'carrito/confirmacion',
    loadComponent: () =>
      import('./pages/pedido-confirmado/pedido-confirmado.page').then(
        (m) => m.PedidoConfirmadoPage,
      ),
  },
];
