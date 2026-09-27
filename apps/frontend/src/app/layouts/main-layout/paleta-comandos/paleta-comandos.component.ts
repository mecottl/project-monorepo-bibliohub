import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { PaletaComandosService } from './paleta-comandos.service';

interface Comando {
  etiqueta: string;
  grupo: 'Ir a' | 'Acciones';
  ruta: string;
  solo?: 'admin';
}

const COMANDOS: Comando[] = [
  { etiqueta: 'Dashboard', grupo: 'Ir a', ruta: '/dashboard', solo: 'admin' },
  { etiqueta: 'Ventas (punto de venta)', grupo: 'Ir a', ruta: '/ventas' },
  { etiqueta: 'Pedidos en línea', grupo: 'Ir a', ruta: '/pedidos-en-linea' },
  { etiqueta: 'Inventario', grupo: 'Ir a', ruta: '/inventario' },
  {
    etiqueta: 'Catálogo: autores, editoriales y categorías',
    grupo: 'Ir a',
    ruta: '/inventario/catalogo',
  },
  { etiqueta: 'Clientes', grupo: 'Ir a', ruta: '/clientes' },
  { etiqueta: 'Proveedores', grupo: 'Ir a', ruta: '/proveedores', solo: 'admin' },
  { etiqueta: 'Pedidos de compra', grupo: 'Ir a', ruta: '/proveedores/pedidos', solo: 'admin' },
  { etiqueta: 'Reportes', grupo: 'Ir a', ruta: '/reportes', solo: 'admin' },
  { etiqueta: 'Historial de ventas', grupo: 'Ir a', ruta: '/reportes/historial', solo: 'admin' },
  { etiqueta: 'Empleados', grupo: 'Ir a', ruta: '/empleados', solo: 'admin' },
  { etiqueta: 'Bitácora', grupo: 'Ir a', ruta: '/bitacora', solo: 'admin' },
  { etiqueta: 'Configuración', grupo: 'Ir a', ruta: '/configuracion' },
  { etiqueta: 'Nuevo libro', grupo: 'Acciones', ruta: '/inventario/nuevo', solo: 'admin' },
  {
    etiqueta: 'Nuevo pedido de compra',
    grupo: 'Acciones',
    ruta: '/proveedores/pedidos/nuevo',
    solo: 'admin',
  },
  { etiqueta: 'Ver la tienda como cliente', grupo: 'Acciones', ruta: '/inicio' },
];

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Paleta de comandos (Ctrl/Cmd + K) para el personal: saltar a cualquier pantalla o acción del panel. */
@Component({
  selector: 'app-paleta-comandos',
  templateUrl: './paleta-comandos.component.html',
  styleUrl: './paleta-comandos.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'teclado($event)' },
})
export class PaletaComandosComponent {
  readonly servicio = inject(PaletaComandosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('entrada');
  private elementoPrevio: HTMLElement | null = null;

  consulta = signal('');
  indice = signal(0);

  resultados = computed(() => {
    const q = norm(this.consulta().trim());
    return COMANDOS.filter((c) => !c.solo || this.auth.isAdmin()).filter(
      (c) => !q || norm(c.etiqueta).includes(q),
    );
  });

  constructor() {
    effect(() => {
      if (this.servicio.abierta()) {
        this.elementoPrevio = document.activeElement as HTMLElement | null;
        this.consulta.set('');
        this.indice.set(0);
        queueMicrotask(() => this.entrada()?.nativeElement.focus());
      } else {
        this.elementoPrevio?.focus();
        this.elementoPrevio = null;
      }
    });
  }

  teclado(e: KeyboardEvent): void {
    const personal = this.auth.isAdmin() || this.auth.isCajero();
    if (personal && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.servicio.alternar();
      return;
    }
    if (!this.servicio.abierta()) return;
    if (e.key === 'Escape') this.servicio.cerrar();
    else if (e.key === 'ArrowDown') this.mover(1, e);
    else if (e.key === 'ArrowUp') this.mover(-1, e);
    else if (e.key === 'Enter') {
      const c = this.resultados()[this.indice()];
      if (c) {
        e.preventDefault();
        this.ir(c);
      }
    }
  }

  onInput(valor: string): void {
    this.consulta.set(valor);
    this.indice.set(0);
  }

  private mover(delta: number, e: Event): void {
    e.preventDefault();
    const n = this.resultados().length;
    if (n) this.indice.update((i) => (i + delta + n) % n);
  }

  ir(c: Comando): void {
    this.servicio.cerrar();
    this.router.navigateByUrl(c.ruta);
  }
}
