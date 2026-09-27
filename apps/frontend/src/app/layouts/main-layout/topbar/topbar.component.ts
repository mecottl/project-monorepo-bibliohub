import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoPanelService } from '@domain/carrito/carrito-panel.service';
import { AuthService } from '@core/auth/auth.service';
import { CatalogoBusquedaService } from '@domain/catalogo/catalogo-busqueda.service';
import { CarritoService } from '@domain/carrito/carrito.service';
import { ListaDeseosService } from '@domain/lista-deseos/lista-deseos.service';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { MenuIconComponent } from '@shared/icons/menu-icon.component';
import { CarritoIconComponent } from '@shared/icons/carrito-icon.component';
import { KodamaAvatarComponent } from '@shared/ui/kodama-avatar/kodama-avatar.component';
import { UsuarioIconComponent } from '@shared/icons/usuario-icon.component';
import { PaletaComandosService } from '@layouts/main-layout/paleta-comandos/paleta-comandos.service';

@Component({
  selector: 'app-topbar',
  imports: [
    RouterLink,
    SearchInputComponent,
    MenuIconComponent,
    CarritoIconComponent,
    UsuarioIconComponent,
    KodamaAvatarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
})
export class TopbarComponent {
  auth = inject(AuthService);
  busqueda = inject(CatalogoBusquedaService);
  carritoService = inject(CarritoService);
  readonly panel = inject(CarritoPanelService);
  readonly paleta = inject(PaletaComandosService);
  private readonly router = inject(Router);
  private readonly deseos = inject(ListaDeseosService);

  mostrarAdminChrome = input.required<boolean>();
  mostrarBusqueda = input(false);
  menuAbierto = input(false);

  menuToggle = output<void>();

  // El carrito abre un panel lateral (no navega); sin sesión de cliente lleva a iniciar sesión.
  abrirCarrito(): void {
    if (!this.auth.isCliente()) {
      this.router.navigate(['/login']);
      return;
    }
    this.panel.alternar();
  }
  logout = output<void>();

  constructor() {
    this.carritoService.cargar();
    this.deseos.cargarIds();
  }
}
