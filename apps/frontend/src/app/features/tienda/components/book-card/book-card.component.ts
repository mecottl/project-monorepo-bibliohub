import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { CarritoService } from '@domain/carrito/carrito.service';
import { CarritoPanelService } from '@domain/carrito/carrito-panel.service';
import { ListaDeseosService } from '@domain/lista-deseos/lista-deseos.service';
import { Libro } from '@domain/catalogo/catalogo.model';
import { ToastService } from '@core/toast/toast.service';

@Component({
  selector: 'app-book-card',
  imports: [CurrencyPipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-card.component.html',
  styleUrl: './book-card.component.css',
})
export class BookCardComponent {
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly carritoService = inject(CarritoService);
  private readonly router = inject(Router);
  private readonly panel = inject(CarritoPanelService);
  readonly deseos = inject(ListaDeseosService);

  libro = input.required<Libro>();

  agregado = signal(false);
  agregando = signal(false);

  /** Etiqueta sobre la portada según el stock. */
  etiqueta = computed(() => {
    const stock = this.libro().stockActual;
    if (stock <= 0) return { texto: 'Agotado', tipo: 'agotado' };
    if (stock <= 5) return { texto: `Últimas ${stock} unidades`, tipo: 'poco' };
    return null;
  });
  agotado = computed(() => this.libro().stockActual <= 0);

  autores = computed(() =>
    (this.libro().libroAutores ?? [])
      .map((relacion) => relacion.autor?.nombre)
      .filter((nombre): nombre is string => !!nombre)
      .join(', '),
  );

  agregarAlCarrito(): void {
    if (!this.auth.isCliente()) {
      this.router.navigate(['/login']);
      return;
    }

    this.agregando.set(true);
    this.carritoService.agregarItem(this.libro().id).subscribe({
      next: () => {
        this.agregando.set(false);
        this.agregado.set(true);
        this.toast.exito(`«${this.libro().titulo}» se agregó al carrito`, {
          etiqueta: 'Ver carrito',
          ejecutar: () => this.panel.abrir(),
        });
        setTimeout(() => this.agregado.set(false), 1500);
      },
      error: () => {
        this.agregando.set(false);
        this.toast.error('No se pudo agregar el libro al carrito');
      },
    });
  }
}
