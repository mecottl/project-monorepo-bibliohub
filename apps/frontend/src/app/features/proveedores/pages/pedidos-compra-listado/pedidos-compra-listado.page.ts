import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { ListaSkeletonComponent } from '@shared/ui/skeleton/lista-skeleton.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { SectionTabsComponent, Pestana } from '@shared/ui/section-tabs/section-tabs.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { DrawerComponent } from '@shared/ui/drawer/drawer.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { ConfirmModalComponent } from '@shared/ui/confirm-modal/confirm-modal.component';
import { ToastService } from '@core/toast/toast.service';
import { ProveedoresService } from '../../services/proveedores.service';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { EstadoPedidoCompra, PedidoCompra } from '../../models/pedido-compra.model';
import { Proveedor } from '../../models/proveedor.model';
import { Libro } from '@domain/catalogo/catalogo.model';

interface LineaPedido {
  libro: Libro;
  cantidadSolicitada: number;
  precioCosto: number;
}

const ETIQUETAS_ESTADO: Record<EstadoPedidoCompra, string> = {
  pendiente: 'Pendiente',
  enviado: 'Enviado',
  recibido_parcial: 'Recibido parcial',
  recibido: 'Recibido',
  cancelado: 'Cancelado',
};

@Component({
  selector: 'app-pedidos-compra-listado',
  imports: [
    DataTableComponent,
    EmptyStateComponent,
    ListaSkeletonComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    DialogComponent,
    DrawerComponent,
    ConfirmModalComponent,
    SearchInputComponent,
    ReactiveFormsModule,
    DatePipe,
  ],
  templateUrl: './pedidos-compra-listado.page.html',
  styleUrl: './pedidos-compra-listado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PedidosCompraListadoPage {
  private readonly proveedoresService = inject(ProveedoresService);
  private readonly catalogoService = inject(CatalogoService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  pedidos = signal<PedidoCompra[]>([]);
  loading = signal(true);

  readonly pestanas: Pestana[] = [
    { etiqueta: 'Proveedores', ruta: '/proveedores' },
    { etiqueta: 'Pedidos de compra', ruta: '/proveedores/pedidos' },
  ];

  readonly etiquetasEstado = ETIQUETAS_ESTADO;

  columnas: DataTableColumn<PedidoCompra>[] = [
    {
      key: 'proveedor',
      label: 'Proveedor',
      formatter: (value) => (value as PedidoCompra['proveedor'])?.nombre ?? '—',
    },
    {
      key: 'fecha',
      label: 'Fecha',
      formatter: (value) => new Date(value as string).toLocaleDateString('es-MX'),
    },
    {
      key: 'estado',
      label: 'Estado',
      formatter: (value) => this.etiquetasEstado[value as EstadoPedidoCompra] ?? String(value),
    },
    {
      key: 'total',
      label: 'Total',
      align: 'right',
      formatter: (value) => `$${Number(value).toFixed(2)}`,
    },
  ];

  // --- Nuevo pedido (modal) ---
  mostrarForm = signal(false);
  proveedores = signal<Proveedor[]>([]);
  resultadosBusqueda = signal<Libro[]>([]);
  lineas = signal<LineaPedido[]>([]);
  guardando = signal(false);
  errorMensaje = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    proveedorId: ['', [Validators.required]],
    notas: [''],
  });

  total = computed(() =>
    this.lineas().reduce((acc, l) => acc + l.cantidadSolicitada * l.precioCosto, 0),
  );

  // --- Detalle / recepción (sidebar, como bitácora: es un registro con historial de
  // avance, no un formulario simple, así que no aplica el patrón de modal) ---
  pedidoSeleccionado = signal<PedidoCompra | null>(null);
  cargandoDetalle = signal(false);
  cantidadesRecibidas = signal<Record<string, number>>({});
  errorDetalle = signal<string | null>(null);
  guardandoRecepcion = signal(false);
  mostrarConfirmCancelar = signal(false);

  constructor() {
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    this.proveedoresService.listarPedidos({}).subscribe({
      next: (res) => {
        this.pedidos.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  // --- Nuevo pedido ---

  abrirCrear(): void {
    this.errorMensaje.set(null);
    this.resultadosBusqueda.set([]);
    this.lineas.set([]);
    this.form.reset({ proveedorId: '', notas: '' });
    this.proveedoresService.listarProveedores().subscribe((data) => this.proveedores.set(data));
    this.mostrarForm.set(true);
  }

  cerrarForm(): void {
    this.mostrarForm.set(false);
  }

  buscarLibro(termino: string): void {
    if (!termino.trim()) {
      this.resultadosBusqueda.set([]);
      return;
    }
    this.catalogoService.buscarLibros({ titulo: termino, limit: 5 }).subscribe((res) => {
      this.resultadosBusqueda.set(res.data);
    });
  }

  agregarLinea(libro: Libro): void {
    if (this.lineas().some((l) => l.libro.id === libro.id)) return;
    this.lineas.update((actuales) => [
      ...actuales,
      { libro, cantidadSolicitada: 1, precioCosto: Number(libro.precioCosto) },
    ]);
    this.resultadosBusqueda.set([]);
  }

  quitarLinea(libroId: string): void {
    this.lineas.update((actuales) => actuales.filter((l) => l.libro.id !== libroId));
  }

  actualizarCantidad(libroId: string, cantidad: number): void {
    this.lineas.update((actuales) =>
      actuales.map((l) => (l.libro.id === libroId ? { ...l, cantidadSolicitada: cantidad } : l)),
    );
  }

  actualizarPrecio(libroId: string, precio: number): void {
    this.lineas.update((actuales) =>
      actuales.map((l) => (l.libro.id === libroId ? { ...l, precioCosto: precio } : l)),
    );
  }

  guardar(): void {
    if (this.form.invalid || this.lineas().length === 0) {
      this.errorMensaje.set('Selecciona un proveedor y agrega al menos un libro.');
      return;
    }

    const valores = this.form.getRawValue();
    this.guardando.set(true);
    this.errorMensaje.set(null);
    this.proveedoresService
      .crearPedido({
        proveedorId: valores.proveedorId,
        notas: valores.notas || undefined,
        items: this.lineas().map((l) => ({
          libroId: l.libro.id,
          cantidadSolicitada: l.cantidadSolicitada,
          precioCosto: l.precioCosto,
        })),
      })
      .subscribe({
        next: (pedido) => {
          this.guardando.set(false);
          this.cerrarForm();
          this.cargar();
          this.abrirDetalle(pedido);
        },
        error: (err) => {
          this.guardando.set(false);
          this.errorMensaje.set(err?.error?.message ?? 'No se pudo crear el pedido.');
        },
      });
  }

  // --- Detalle / recepción ---

  abrirDetalle(pedido: PedidoCompra): void {
    this.pedidoSeleccionado.set(pedido);
    this.errorDetalle.set(null);
    this.cargandoDetalle.set(true);
    this.proveedoresService.obtenerPedido(pedido.id).subscribe({
      next: (completo) => {
        this.pedidoSeleccionado.set(completo);
        // Si aún no se ha recibido nada, se asume la recepción más común (todo lo
        // solicitado llegó) — el empleado corrige la cantidad solo si fue parcial.
        this.cantidadesRecibidas.set(
          Object.fromEntries(
            (completo.detalles ?? []).map((d) => [
              d.id,
              d.cantidadRecibida || d.cantidadSolicitada,
            ]),
          ),
        );
        this.cargandoDetalle.set(false);
      },
      error: () => this.cargandoDetalle.set(false),
    });
  }

  cerrarDetalle(): void {
    this.pedidoSeleccionado.set(null);
  }

  puedeRecibir(): boolean {
    const estado = this.pedidoSeleccionado()?.estado;
    return estado === 'pendiente' || estado === 'enviado' || estado === 'recibido_parcial';
  }

  onCantidadChange(detalleId: string, valor: number): void {
    this.cantidadesRecibidas.update((actuales) => ({ ...actuales, [detalleId]: valor }));
  }

  registrarRecepcion(): void {
    const pedido = this.pedidoSeleccionado();
    if (!pedido) return;

    const items = (pedido.detalles ?? []).map((d) => ({
      detalleId: d.id,
      cantidadRecibida: this.cantidadesRecibidas()[d.id] ?? d.cantidadRecibida,
    }));

    this.guardandoRecepcion.set(true);
    this.errorDetalle.set(null);
    this.proveedoresService.recibirPedido(pedido.id, items).subscribe({
      next: (actualizado) => {
        this.pedidoSeleccionado.set(actualizado);
        this.cantidadesRecibidas.set(
          Object.fromEntries(
            (actualizado.detalles ?? []).map((d) => [
              d.id,
              d.cantidadRecibida || d.cantidadSolicitada,
            ]),
          ),
        );
        this.guardandoRecepcion.set(false);
        this.pedidos.update((actuales) =>
          actuales.map((p) => (p.id === actualizado.id ? actualizado : p)),
        );
        this.toast.exito(`Recepción registrada: ${this.etiquetasEstado[actualizado.estado]}.`);
      },
      error: (err) => {
        this.guardandoRecepcion.set(false);
        this.errorDetalle.set(err?.error?.message ?? 'No se pudo registrar la recepción.');
      },
    });
  }

  pedirCancelar(): void {
    this.mostrarConfirmCancelar.set(true);
  }

  confirmarCancelar(): void {
    const pedido = this.pedidoSeleccionado();
    if (!pedido) return;

    this.proveedoresService.cancelarPedido(pedido.id).subscribe({
      next: (actualizado) => {
        this.pedidoSeleccionado.set(actualizado);
        this.mostrarConfirmCancelar.set(false);
        this.pedidos.update((actuales) =>
          actuales.map((p) => (p.id === actualizado.id ? actualizado : p)),
        );
      },
      error: (err) => {
        this.mostrarConfirmCancelar.set(false);
        this.errorDetalle.set(err?.error?.message ?? 'No se pudo cancelar el pedido.');
      },
    });
  }

  cancelarModalCancelar(): void {
    this.mostrarConfirmCancelar.set(false);
  }
}
