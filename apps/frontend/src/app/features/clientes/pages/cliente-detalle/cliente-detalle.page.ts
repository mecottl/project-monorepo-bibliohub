import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ToastService } from '@core/toast/toast.service';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { NivelClienteComponent } from '@shared/ui/nivel-cliente/nivel-cliente.component';
import { InfoPuntos, PuntosService } from '@domain/puntos/puntos.service';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { DevolucionPanelComponent } from '@shared/ui/devolucion-panel/devolucion-panel.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { KodamaAvatarComponent } from '@shared/ui/kodama-avatar/kodama-avatar.component';
import { Pestana, SectionTabsComponent } from '@shared/ui/section-tabs/section-tabs.component';
import { ClientesService } from '@domain/clientes/clientes.service';
import { Cliente, TipoAjustePuntos } from '@domain/clientes/cliente.model';
import { MovimientoPuntos } from '@domain/cuenta/cuenta.service';
import { VentasService } from '@domain/ventas/ventas.service';
import { Venta } from '@domain/ventas/venta.model';
import { PedidosService } from '@domain/pedidos/pedidos.service';
import { PedidoLinea } from '@domain/pedidos/pedido.model';
import { ETIQUETAS_ESTADO, numeroOrden } from '@domain/pedidos/pedido-estado';

type PestanaHistorial = 'puntos' | 'compras' | 'pedidos';

const MOTIVOS_AJUSTE: Record<TipoAjustePuntos, string[]> = {
  ganado: ['Bono de bienvenida', 'Compensación por queja', 'Promoción especial'],
  canjeado: ['Corrección de captura', 'Ajuste administrativo'],
};

const moneda = (v: unknown) => `$${Number(v).toFixed(2)}`;
const fecha = (v: unknown) => new Date(v as string).toLocaleDateString('es-MX');

@Component({
  selector: 'app-cliente-detalle',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    DataTableComponent,
    EmptyStateComponent,
    KodamaAvatarComponent,
    SectionTabsComponent,
    DialogComponent,
    DevolucionPanelComponent,
    NivelClienteComponent,
  ],
  templateUrl: './cliente-detalle.page.html',
  styleUrl: './cliente-detalle.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClienteDetallePage {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly clientes = inject(ClientesService);
  private readonly ventas = inject(VentasService);
  private readonly pedidos = inject(PedidosService);
  private readonly toast = inject(ToastService);
  private readonly puntos = inject(PuntosService);
  nivel = signal<InfoPuntos | null>(null);
  private readonly fb = inject(FormBuilder);

  private readonly id = this.route.snapshot.paramMap.get('id') ?? '';

  cliente = signal<Cliente | null>(null);
  cargando = signal(true);
  noEncontrado = signal(false);

  // --- Editar datos ---
  guardandoEdicion = signal(false);
  errorEdicion = signal<string | null>(null);
  editarForm = this.fb.nonNullable.group({
    // Sin required: un cliente puede existir "solo teléfono" y no tener nombre todavía.
    nombre: ['', [Validators.minLength(2)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    email: ['', [Validators.email]],
    cuentaActiva: [true],
  });

  // --- Ajuste de puntos ---
  guardandoAjuste = signal(false);
  errorAjuste = signal<string | null>(null);
  ajusteForm = this.fb.nonNullable.group({
    tipo: this.fb.nonNullable.control<TipoAjustePuntos>('ganado', Validators.required),
    puntos: [1, [Validators.required, Validators.min(1)]],
    concepto: [''],
  });
  private valoresAjuste = toSignal(
    this.ajusteForm.valueChanges.pipe(startWith(this.ajusteForm.getRawValue())),
    { initialValue: this.ajusteForm.getRawValue() },
  );
  tipoAjuste = computed(() => this.valoresAjuste().tipo ?? 'ganado');
  motivosSugeridos = computed(() => MOTIVOS_AJUSTE[this.tipoAjuste()]);
  deltaAjuste = computed(() => {
    const puntos = Number(this.valoresAjuste().puntos) || 0;
    return this.tipoAjuste() === 'canjeado' ? -Math.abs(puntos) : Math.abs(puntos);
  });
  saldoResultante = computed(() => (this.cliente()?.puntosSaldo ?? 0) + this.deltaAjuste());
  saldoNegativo = computed(() => this.saldoResultante() < 0);

  // --- Historial ---
  readonly pestanas: Pestana[] = [
    { etiqueta: 'Puntos', valor: 'puntos' },
    { etiqueta: 'Compras en tienda', valor: 'compras' },
    { etiqueta: 'Pedidos en línea', valor: 'pedidos' },
  ];
  pestana = signal<PestanaHistorial>('puntos');
  cargandoHist = signal(false);
  movimientos = signal<MovimientoPuntos[] | null>(null);
  compras = signal<Venta[] | null>(null);
  pedidosLinea = signal<PedidoLinea[] | null>(null);

  readonly columnasPuntos: DataTableColumn<MovimientoPuntos>[] = [
    { key: 'fecha', label: 'Fecha', formatter: fecha },
    {
      key: 'concepto',
      label: 'Concepto',
      formatter: (v, m) =>
        (v as string | null) ?? (m.tipo === 'ganado' ? 'Puntos ganados' : 'Puntos canjeados'),
    },
    { key: 'canal', label: 'Canal', formatter: (v) => (v === 'pos' ? 'Tienda' : 'En línea') },
    {
      key: 'puntos',
      label: 'Puntos',
      align: 'right',
      formatter: (v, m) => `${m.tipo === 'ganado' ? '+' : '−'}${v}`,
      cellClass: (_v, m) => (m.tipo === 'ganado' ? '' : 'cell-danger'),
      sortValue: (m) => (m.tipo === 'ganado' ? m.puntos : -m.puntos),
    },
  ];
  readonly columnasCompras: DataTableColumn<Venta>[] = [
    { key: 'fecha', label: 'Fecha', formatter: fecha },
    { key: 'id', label: 'Folio', formatter: (v) => String(v).slice(0, 8).toUpperCase() },
    {
      key: 'medioPago',
      label: 'Pago',
      formatter: (v) => (v === 'efectivo' ? 'Efectivo' : 'Tarjeta'),
    },
    {
      key: 'estado',
      label: 'Estado',
      formatter: (v) => (v === 'cancelada' ? 'Cancelada' : 'Completada'),
    },
    { key: 'total', label: 'Total', align: 'right', formatter: moneda },
  ];
  readonly columnasPedidos: DataTableColumn<PedidoLinea>[] = [
    { key: 'fecha', label: 'Fecha', formatter: fecha },
    { key: 'id', label: 'Pedido', formatter: (_v, p) => numeroOrden(p) },
    {
      key: 'estado',
      label: 'Estado',
      formatter: (v) => ETIQUETAS_ESTADO[v as PedidoLinea['estado']],
    },
    { key: 'total', label: 'Total', align: 'right', formatter: moneda },
  ];

  // Devolución de una compra: el cajero solo las de tienda; el admin también las de pedidos en línea.
  devolucionDe = signal<{ origen: 'venta' | 'pedido'; id: string } | null>(null);

  devolverVenta(v: Venta): void {
    this.devolucionDe.set({ origen: 'venta', id: v.id });
  }

  devolverPedido(p: PedidoLinea): void {
    if (!this.auth.isCajero()) this.devolucionDe.set({ origen: 'pedido', id: p.id });
  }

  alRegistrarDevolucion(): void {
    // Los totales y el saldo de puntos cambian: se vuelve a leer al cliente y su historial.
    this.compras.set(null);
    this.pedidosLinea.set(null);
    this.movimientos.set(null);
    this.clientes.obtenerCliente(this.id).subscribe((c) => this.cliente.set(c));
    this.cargarPestana(this.pestana());
  }

  constructor() {
    this.clientes.obtenerCliente(this.id).subscribe({
      next: (c) => {
        this.aplicarCliente(c);
        this.cargando.set(false);
        this.cargarPestana('puntos');
        this.puntos.deCliente(this.id).subscribe((i) => this.nivel.set(i));
      },
      error: () => {
        this.noEncontrado.set(true);
        this.cargando.set(false);
      },
    });
  }

  private aplicarCliente(c: Cliente): void {
    this.cliente.set(c);
    this.editarForm.reset({
      nombre: c.nombre ?? '',
      telefono: c.telefono,
      email: c.email ?? '',
      cuentaActiva: c.cuentaActiva,
    });
  }

  guardarEdicion(): void {
    const c = this.cliente();
    if (!c || this.editarForm.invalid) {
      this.editarForm.markAllAsTouched();
      return;
    }
    this.guardandoEdicion.set(true);
    this.errorEdicion.set(null);
    const { nombre, telefono, email, cuentaActiva } = this.editarForm.getRawValue();
    this.clientes
      .actualizarCliente(c.id, {
        nombre: nombre || null,
        telefono,
        email: email || undefined,
        cuentaActiva,
      })
      .subscribe({
        next: (actualizado) => {
          this.aplicarCliente(actualizado);
          this.guardandoEdicion.set(false);
          this.toast.exito('Datos del cliente guardados.');
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoEdicion.set(false);
          this.errorEdicion.set(this.mensaje(err, 'No se pudo guardar el cliente.'));
        },
      });
  }

  elegirTipoAjuste(tipo: TipoAjustePuntos): void {
    this.ajusteForm.controls.tipo.setValue(tipo);
    this.ajusteForm.controls.concepto.setValue('');
  }

  cambiarCantidad(paso: number): void {
    const actual = Number(this.ajusteForm.controls.puntos.value) || 0;
    this.ajusteForm.controls.puntos.setValue(Math.max(1, actual + paso));
  }

  usarMotivo(motivo: string): void {
    this.ajusteForm.controls.concepto.setValue(motivo);
  }

  ajustarPuntos(): void {
    const c = this.cliente();
    if (!c || this.ajusteForm.invalid || this.saldoNegativo()) {
      this.ajusteForm.markAllAsTouched();
      return;
    }
    this.guardandoAjuste.set(true);
    this.errorAjuste.set(null);
    const { tipo, puntos, concepto } = this.ajusteForm.getRawValue();
    this.clientes.ajustarPuntos(c.id, { tipo, puntos, concepto: concepto || undefined }).subscribe({
      next: (actualizado) => {
        this.cliente.set(actualizado);
        this.ajusteForm.reset({ tipo: 'ganado', puntos: 1, concepto: '' });
        this.guardandoAjuste.set(false);
        this.toast.exito('Ajuste de puntos aplicado.');
        this.movimientos.set(null);
        if (this.pestana() === 'puntos') this.cargarPestana('puntos');
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoAjuste.set(false);
        this.errorAjuste.set(this.mensaje(err, 'No se pudo ajustar el saldo de puntos.'));
      },
    });
  }

  cambiarPestana(valor: string): void {
    const p = valor as PestanaHistorial;
    this.pestana.set(p);
    this.cargarPestana(p);
  }

  private cargarPestana(p: PestanaHistorial): void {
    const c = this.cliente();
    if (!c) return;
    const listo = () => this.cargandoHist.set(false);
    if (p === 'puntos' && this.movimientos() === null) {
      this.cargandoHist.set(true);
      this.clientes.movimientosPuntos(c.id).subscribe({
        next: (d) => (this.movimientos.set(d), listo()),
        error: listo,
      });
    } else if (p === 'compras' && this.compras() === null) {
      this.cargandoHist.set(true);
      this.ventas.listarPorCliente(c.id).subscribe({
        next: (d) => (this.compras.set(d), listo()),
        error: listo,
      });
    } else if (p === 'pedidos' && this.pedidosLinea() === null) {
      this.cargandoHist.set(true);
      this.pedidos.listarPedidosDeCliente(c.id).subscribe({
        next: (d) => (this.pedidosLinea.set(d), listo()),
        error: listo,
      });
    }
  }

  private mensaje(err: HttpErrorResponse, porDefecto: string): string {
    const m = err.error?.message;
    if (Array.isArray(m)) return m[0] ?? porDefecto;
    return typeof m === 'string' ? m : porDefecto;
  }
}
