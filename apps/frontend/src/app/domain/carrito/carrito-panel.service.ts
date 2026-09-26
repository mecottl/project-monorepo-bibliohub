import { Injectable, signal } from '@angular/core';

/** Estado del panel lateral derecho con el resumen del carrito (botón del encabezado). */
@Injectable({ providedIn: 'root' })
export class CarritoPanelService {
  readonly abierto = signal(false);

  abrir(): void {
    this.abierto.set(true);
  }
  cerrar(): void {
    this.abierto.set(false);
  }
  alternar(): void {
    this.abierto.update((v) => !v);
  }
}
