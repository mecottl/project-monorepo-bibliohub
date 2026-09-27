import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PaletaComandosService {
  readonly abierta = signal(false);

  abrir(): void {
    this.abierta.set(true);
  }
  cerrar(): void {
    this.abierta.set(false);
  }
  alternar(): void {
    this.abierta.update((v) => !v);
  }
}
