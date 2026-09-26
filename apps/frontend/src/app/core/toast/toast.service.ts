import { Injectable, signal } from '@angular/core';

export type TipoToast = 'exito' | 'error' | 'info' | 'aviso';

export interface Toast {
  id: number;
  tipo: TipoToast;
  mensaje: string;
  /** Acción opcional (p. ej. "Deshacer"). */
  accion?: { etiqueta: string; ejecutar: () => void };
}

const DURACION_MS: Record<TipoToast, number> = {
  exito: 3500,
  info: 4000,
  aviso: 5000,
  error: 6500,
};
const MAX_VISIBLES = 4;

/** Avisos breves y no bloqueantes (guardado, errores, "agregado al carrito"). Los renderiza <app-toast-host>. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private siguiente = 1;

  exito(mensaje: string, accion?: Toast['accion']): void {
    this.mostrar('exito', mensaje, accion);
  }
  error(mensaje: string): void {
    this.mostrar('error', mensaje);
  }
  info(mensaje: string): void {
    this.mostrar('info', mensaje);
  }
  aviso(mensaje: string): void {
    this.mostrar('aviso', mensaje);
  }

  cerrar(id: number): void {
    this.toasts.update((lista) => lista.filter((t) => t.id !== id));
  }

  private mostrar(tipo: TipoToast, mensaje: string, accion?: Toast['accion']): void {
    const id = this.siguiente++;
    this.toasts.update((lista) => [...lista, { id, tipo, mensaje, accion }].slice(-MAX_VISIBLES));
    setTimeout(() => this.cerrar(id), DURACION_MS[tipo]);
  }
}
