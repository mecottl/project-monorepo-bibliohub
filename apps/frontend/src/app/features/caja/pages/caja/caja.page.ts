import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { ToastService } from '@core/toast/toast.service';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { StatCardComponent } from '@shared/ui/stat-card/stat-card.component';
import { exportarExcel } from '@shared/utils/excel/excel-export';
import { CajaService, TurnoCaja } from '@domain/caja/caja.service';

const moneda = (v: unknown) => `${Number(v) < 0 ? '-' : ''}$${Math.abs(Number(v)).toFixed(2)}`;
const fechaHora = (v: unknown) =>
  new Date(v as string).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });

@Component({
  selector: 'app-caja',
  imports: [
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
    DataTableComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    PaginationComponent,
    StatCardComponent,
  ],
  templateUrl: './caja.page.html',
  styleUrl: './caja.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CajaPage {
  private readonly caja = inject(CajaService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  turno = signal<TurnoCaja | null>(null);
  cargandoTurno = signal(true);
  error = signal<string | null>(null);
  trabajando = signal(false);

  fondoInicial = signal('');
  efectivoContado = signal('');
  notas = signal('');
  confirmandoCierre = signal(false);

  // Historial de cortes
  turnos = signal<TurnoCaja[]>([]);
  total = signal(0);
  page = signal(1);
  readonly limit = 10;
  desde = signal('');
  hasta = signal('');
  cargandoHistorial = signal(false);
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.limit)));

  private contado = computed(() => this.aNumero(this.efectivoContado()));
  diferencia = computed(() => {
    const t = this.turno();
    const c = this.contado();
    return t && c !== null ? Math.round((c - t.resumen.efectivoEsperado) * 100) / 100 : null;
  });

  readonly columnas = computed<DataTableColumn<TurnoCaja>[]>(() => [
    { key: 'abiertoEn', label: 'Apertura', formatter: fechaHora },
    ...(this.auth.isAdmin()
      ? [{ key: 'empleadoNombre', label: 'Cajero' } as DataTableColumn<TurnoCaja>]
      : []),
    {
      key: 'cerradoEn',
      label: 'Estado',
      formatter: (v) => (v ? 'Cerrado' : 'Abierto'),
    },
    { key: 'fondoInicial', label: 'Fondo', align: 'right', formatter: moneda },
    {
      key: 'resumen',
      label: 'Esperado',
      align: 'right',
      formatter: (_v, t) => moneda(t.resumen.efectivoEsperado),
      sortValue: (t) => t.resumen.efectivoEsperado,
    },
    {
      key: 'efectivoContado',
      label: 'Contado',
      align: 'right',
      formatter: (v) => (v === null ? '—' : moneda(v)),
    },
    {
      key: 'diferencia',
      label: 'Diferencia',
      align: 'right',
      formatter: (v) => (v === null ? '—' : `${Number(v) > 0 ? '+' : ''}${moneda(v)}`),
      cellClass: (v) => (v !== null && Number(v) !== 0 ? 'cell-danger' : ''),
    },
  ]);

  constructor() {
    this.cargarTurno();
    this.cargarHistorial();
  }

  private aNumero(texto: string): number | null {
    const t = texto.trim().replace(',', '.');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  private cargarTurno(): void {
    this.cargandoTurno.set(true);
    this.caja.turnoActual().subscribe({
      next: (r) => {
        this.turno.set(r.turno);
        this.cargandoTurno.set(false);
      },
      error: () => this.cargandoTurno.set(false),
    });
  }

  cargarHistorial(): void {
    this.cargandoHistorial.set(true);
    this.caja
      .listar({
        desde: this.desde(),
        hasta: this.hasta(),
        page: this.page(),
        limit: this.limit,
      })
      .subscribe({
        next: (r) => {
          this.turnos.set(r.data);
          this.total.set(r.total);
          this.cargandoHistorial.set(false);
        },
        error: () => this.cargandoHistorial.set(false),
      });
  }

  filtrar(): void {
    this.page.set(1);
    this.cargarHistorial();
  }

  cambiarPagina(p: number): void {
    this.page.set(p);
    this.cargarHistorial();
  }

  abrirTurno(): void {
    const fondo = this.aNumero(this.fondoInicial());
    if (fondo === null) {
      this.error.set('Escribe el fondo inicial (puede ser 0).');
      return;
    }
    this.trabajando.set(true);
    this.error.set(null);
    this.caja.abrir(fondo).subscribe({
      next: (t) => {
        this.turno.set(t);
        this.fondoInicial.set('');
        this.trabajando.set(false);
        this.toast.exito('Turno abierto. Ya puedes cobrar en ventas.');
        this.filtrar();
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        this.error.set(err.error?.message ?? 'No se pudo abrir el turno.');
      },
    });
  }

  cerrarTurno(): void {
    const t = this.turno();
    const contado = this.contado();
    if (!t || contado === null) {
      this.error.set('Escribe el efectivo contado (puede ser 0).');
      return;
    }
    this.trabajando.set(true);
    this.error.set(null);
    this.caja.cerrar(t.id, contado, this.notas().trim()).subscribe({
      next: (cerrado) => {
        this.turno.set(null);
        this.ultimoCorte.set(cerrado);
        this.efectivoContado.set('');
        this.notas.set('');
        this.confirmandoCierre.set(false);
        this.trabajando.set(false);
        this.toast.exito('Turno cerrado.');
        this.filtrar();
      },
      error: (err: HttpErrorResponse) => {
        this.trabajando.set(false);
        this.confirmandoCierre.set(false);
        this.error.set(err.error?.message ?? 'No se pudo cerrar el turno.');
      },
    });
  }

  ultimoCorte = signal<TurnoCaja | null>(null);

  exportar(): void {
    this.caja
      .listar({ desde: this.desde(), hasta: this.hasta(), page: 1, limit: 1000 })
      .subscribe((r) => {
        const columnas: DataTableColumn<TurnoCaja>[] = [
          ...this.columnas(),
          {
            key: 'notas',
            label: 'Notas',
            formatter: (v) => (v as string | null) ?? '',
          },
        ];
        exportarExcel(
          `cortes-de-caja_${this.desde() || 'inicio'}_${this.hasta() || 'hoy'}`,
          columnas,
          r.data,
        );
      });
  }
}
