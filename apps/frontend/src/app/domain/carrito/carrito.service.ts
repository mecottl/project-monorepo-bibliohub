import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { catchError, concatMap, from, of, tap, toArray } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';
import { AuthService } from '@core/auth/auth.service';
import { Carrito, ItemCarrito } from '@domain/pedidos/pedido.model';

const CARRITO_VACIO: Carrito = { id: '', items: [], totalItems: 0, subtotal: 0 };
const CLAVE_LOCAL = 'carrito-invitado';

export type LibroCarrito = ItemCarrito['libro'];

interface ItemLocal {
  libroId: string;
  cantidad: number;
  libro: LibroCarrito;
}

/**
 * Carrito con dos modos: cliente con sesión (en el servidor) e invitado (localStorage). Al iniciar
 * sesión o registrarse, lo que el invitado juntó se fusiona con el carrito del servidor.
 */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = `${API_BASE_URL}/carrito`;

  carrito = signal<Carrito>(CARRITO_VACIO);

  constructor() {
    effect(() => {
      const esCliente = this.auth.isCliente();
      untracked(() => (esCliente ? this.fusionarLocal() : this.mostrarLocal()));
    });
  }

  cargar(): void {
    if (!this.auth.isCliente()) {
      this.mostrarLocal();
      return;
    }
    this.http.get<Carrito>(this.baseUrl).subscribe((carrito) => this.carrito.set(carrito));
  }

  agregarItem(libro: LibroCarrito, cantidad = 1) {
    if (!this.auth.isCliente()) {
      return this.modificarLocal((items) => {
        const existente = items.find((i) => i.libroId === libro.id);
        if (existente)
          existente.cantidad = Math.min(existente.cantidad + cantidad, libro.stockActual);
        else items.push({ libroId: libro.id, cantidad, libro });
      });
    }
    return this.http
      .post<Carrito>(`${this.baseUrl}/items`, { libroId: libro.id, cantidad })
      .pipe(tap((carrito) => this.carrito.set(carrito)));
  }

  actualizarItem(libroId: string, cantidad: number) {
    if (!this.auth.isCliente()) {
      return this.modificarLocal((items) => {
        const item = items.find((i) => i.libroId === libroId);
        if (item) item.cantidad = Math.min(cantidad, item.libro.stockActual);
      });
    }
    return this.http
      .patch<Carrito>(`${this.baseUrl}/items/${libroId}`, { cantidad })
      .pipe(tap((carrito) => this.carrito.set(carrito)));
  }

  quitarItem(libroId: string) {
    if (!this.auth.isCliente()) {
      return this.modificarLocal((items) => {
        const i = items.findIndex((x) => x.libroId === libroId);
        if (i >= 0) items.splice(i, 1);
      });
    }
    return this.http
      .delete<Carrito>(`${this.baseUrl}/items/${libroId}`)
      .pipe(tap((carrito) => this.carrito.set(carrito)));
  }

  vaciar() {
    if (!this.auth.isCliente()) return this.modificarLocal((items) => (items.length = 0));
    return this.http
      .delete<Carrito>(this.baseUrl)
      .pipe(tap((carrito) => this.carrito.set(carrito)));
  }

  limpiarLocal(): void {
    this.carrito.set(CARRITO_VACIO);
  }

  /** Vacía el carrito del navegador (tras una compra como invitado). */
  vaciarInvitado(): void {
    this.guardarLocal([]);
  }

  // --- Modo invitado ---

  private leerLocal(): ItemLocal[] {
    try {
      const datos = JSON.parse(localStorage.getItem(CLAVE_LOCAL) ?? '[]');
      return Array.isArray(datos) ? datos : [];
    } catch {
      return [];
    }
  }

  private aCarrito(items: ItemLocal[]): Carrito {
    const conSubtotal: ItemCarrito[] = items.map((i) => ({
      id: i.libroId,
      libroId: i.libroId,
      cantidad: i.cantidad,
      libro: i.libro,
      subtotal: Number(i.libro.precioVenta) * i.cantidad,
    }));
    return {
      id: '',
      items: conSubtotal,
      totalItems: items.reduce((n, i) => n + i.cantidad, 0),
      subtotal: conSubtotal.reduce((n, i) => n + i.subtotal, 0),
    };
  }

  private guardarLocal(items: ItemLocal[]): Carrito {
    try {
      if (items.length) localStorage.setItem(CLAVE_LOCAL, JSON.stringify(items));
      else localStorage.removeItem(CLAVE_LOCAL);
    } catch {
      // Sin almacenamiento (modo privado): el carrito vive solo mientras la página siga abierta.
    }
    const carrito = this.aCarrito(items);
    this.carrito.set(carrito);
    return carrito;
  }

  private mostrarLocal(): void {
    this.carrito.set(this.aCarrito(this.leerLocal()));
  }

  private modificarLocal(cambio: (items: ItemLocal[]) => void) {
    const items = this.leerLocal();
    cambio(items);
    return of(this.guardarLocal(items));
  }

  // Al iniciar sesión / registrarse: lo del invitado se suma al carrito del servidor. Lo que ya no
  // alcance por stock se descarta en silencio (el servidor rechaza esa línea).
  private fusionarLocal(): void {
    const items = this.leerLocal();
    if (!items.length) return;
    from(items)
      .pipe(
        concatMap((i) =>
          this.http
            .post<Carrito>(`${this.baseUrl}/items`, { libroId: i.libroId, cantidad: i.cantidad })
            .pipe(catchError(() => of(null))),
        ),
        toArray(),
      )
      .subscribe(() => {
        this.guardarLocal([]);
        this.cargar();
      });
  }
}
