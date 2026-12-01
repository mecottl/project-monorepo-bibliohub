import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ToastService } from '@core/toast/toast.service';
import {
  DevolucionesService,
  DisponibleDevolucion,
  OrigenDevolucion,
} from '@domain/devoluciones/devoluciones.service';

/**
 * Devoluciones parciales de una venta en tienda o de un pedido en línea: muestra lo que se puede
 * devolver, el reembolso resultante y las devoluciones ya registradas.
 */
@Component({
  selector: 'app-devolucion-panel',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './devolucion-panel.component.html',
  styleUrl: './devolucion-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DevolucionPanelComponent {
  private readonly api = inject(DevolucionesService);
  private readonly toast = inject(ToastService);

  origen = input.required<OrigenDevolucion>();
  origenId = input.required<string>();
  /** Se emite tras registrar una devolución (para refrescar totales, stock o listados). */
  registrada = output<void>();

  datos = signal<DisponibleDevolucion | null>(null);
  cargando = signal(true);
  error = signal<string | null>(null);
  abierto = signal(false);
  confirmando = signal(false);
  enviando = signal(false);
  cantidades = signal<Record<string, number>>({});
  motivo = signal('');

  reembolso = computed(() => {
    const d = this.datos();
    if (!d) return 0;
    const q = this.cantidades();
    return (
      Math.round(
        d.lineas.reduce((s, l) => s + (q[l.libroId] ?? 0) * l.reembolsoUnitario, 0) * 100,
      ) / 100
    );
  });
  unidades = computed(() => Object.values(this.cantidades()).reduce((s, n) => s + n, 0));
  textoUnidades = computed(() =>
    this.unidades() === 1 ? '1 unidad' : `${this.unidades()} unidades`,
  );

  constructor() {
    effect(() => {
      // Recarga al cambiar de compra.
      this.origen();
      this.origenId();
      this.cargar();
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.disponible(this.origen(), this.origenId()).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.datos.set(null);
        this.cargando.set(false);
        this.error.set(err.error?.message ?? 'No se pudieron cargar las devoluciones.');
      },
    });
  }

  abrir(): void {
    this.cantidades.set({});
    this.motivo.set('');
    this.confirmando.set(false);
    this.error.set(null);
    this.abierto.set(true);
  }

  cancelar(): void {
    this.abierto.set(false);
    this.confirmando.set(false);
  }

  cambiar(libroId: string, paso: number, max: number): void {
    this.cantidades.update((q) => {
      const n = Math.min(Math.max((q[libroId] ?? 0) + paso, 0), max);
      const { [libroId]: _quitado, ...resto } = q;
      return n > 0 ? { ...resto, [libroId]: n } : resto;
    });
  }

  registrar(): void {
    const items = Object.entries(this.cantidades()).map(([libroId, cantidad]) => ({
      libroId,
      cantidad,
    }));
    if (!items.length) return;
    this.enviando.set(true);
    this.error.set(null);
    this.api.crear(this.origen(), this.origenId(), items, this.motivo().trim()).subscribe({
      next: (d) => {
        this.enviando.set(false);
        this.abierto.set(false);
        this.confirmando.set(false);
        this.toast.exito(`Devolución registrada: ${this.formato(d.monto)} reembolsados.`);
        this.cargar();
        this.registrada.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.confirmando.set(false);
        const m = err.error?.message;
        this.error.set(
          Array.isArray(m)
            ? m[0]
            : typeof m === 'string'
              ? m
              : 'No se pudo registrar la devolución.',
        );
      },
    });
  }

  private formato(n: number): string {
    return `$${n.toFixed(2)}`;
  }
}
