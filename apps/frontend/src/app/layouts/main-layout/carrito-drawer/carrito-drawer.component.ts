import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs/operators';
import { CarritoService } from '@domain/carrito/carrito.service';
import { CarritoPanelService } from '@domain/carrito/carrito-panel.service';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';

const FOCUSABLES =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Panel lateral derecho con el resumen del carrito: editar cantidades, ver el subtotal e ir a pagar. */
@Component({
  selector: 'app-carrito-drawer',
  imports: [CurrencyPipe, RouterLink, EmptyStateComponent],
  templateUrl: './carrito-drawer.component.html',
  styleUrl: './carrito-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'teclado($event)' },
})
export class CarritoDrawerComponent {
  readonly panel = inject(CarritoPanelService);
  readonly carritoService = inject(CarritoService);
  private readonly router = inject(Router);

  readonly carrito = this.carritoService.carrito;
  private readonly contenedor = viewChild<ElementRef<HTMLElement>>('dialogo');
  private elementoPrevio: HTMLElement | null = null;

  constructor() {
    // Al abrir: recuerda el foco y lo lleva al panel; al cerrar lo devuelve al botón que lo abrió.
    effect(() => {
      if (this.panel.abierto()) {
        this.elementoPrevio = document.activeElement as HTMLElement | null;
        this.carritoService.cargar();
        queueMicrotask(() =>
          this.contenedor()?.nativeElement.querySelector<HTMLElement>('button')?.focus(),
        );
      } else {
        this.elementoPrevio?.focus();
        this.elementoPrevio = null;
      }
    });

    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.panel.cerrar());
  }

  teclado(evento: KeyboardEvent): void {
    if (!this.panel.abierto()) return;
    if (evento.key === 'Escape') {
      this.panel.cerrar();
      return;
    }
    if (evento.key !== 'Tab') return;

    // Trampa de foco dentro del diálogo.
    const focos = Array.from(
      this.contenedor()?.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLES) ?? [],
    );
    if (!focos.length) return;
    const primero = focos[0];
    const ultimo = focos[focos.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      ultimo.focus();
      evento.preventDefault();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      primero.focus();
      evento.preventDefault();
    }
  }

  cambiarCantidad(libroId: string, cantidad: number): void {
    if (cantidad <= 0) this.carritoService.quitarItem(libroId).subscribe();
    else this.carritoService.actualizarItem(libroId, cantidad).subscribe();
  }

  quitar(libroId: string): void {
    this.carritoService.quitarItem(libroId).subscribe();
  }

  irAPagar(): void {
    this.panel.cerrar();
    this.router.navigate(['/carrito']);
  }
}
