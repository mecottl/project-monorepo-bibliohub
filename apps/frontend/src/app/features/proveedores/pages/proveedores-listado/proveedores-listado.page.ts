import { SkeletonComponent } from '@shared/ui/skeleton/skeleton.component';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { ConfirmModalComponent } from '@shared/ui/confirm-modal/confirm-modal.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { SectionTabsComponent, Pestana } from '@shared/ui/section-tabs/section-tabs.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { ProveedoresService } from '../../services/proveedores.service';
import { Proveedor } from '../../models/proveedor.model';
import { HistorialPrecio } from '../../models/historial-precio.model';
import { resumirPorLibro, ResumenLibro, ultimoPorProveedor } from '../../utils/precios';
import { CurrencyPipe, DatePipe } from '@angular/common';

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-proveedores-listado',
  imports: [
    ReactiveFormsModule,
    DataTableComponent,
    SearchInputComponent,
    ConfirmModalComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    DialogComponent,
    SkeletonComponent,
    CurrencyPipe,
    DatePipe,
  ],
  templateUrl: './proveedores-listado.page.html',
  styleUrl: './proveedores-listado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProveedoresListadoPage {
  private readonly proveedoresService = inject(ProveedoresService);
  private readonly fb = inject(FormBuilder);

  proveedores = signal<Proveedor[]>([]);
  busqueda = signal('');
  loading = signal(true);

  proveedoresFiltrados = computed(() => {
    const termino = normalizar(this.busqueda());
    if (!termino) return this.proveedores();
    return this.proveedores().filter((p) => normalizar(p.nombre).includes(termino));
  });
  // --- Historial de precios ---
  proveedorPrecios = signal<Proveedor | null>(null);
  historial = signal<HistorialPrecio[]>([]);
  cargandoHistorial = signal(false);
  resumen = computed<ResumenLibro[]>(() => resumirPorLibro(this.historial()));
  libroComparado = signal<ResumenLibro | null>(null);
  comparativa = signal<HistorialPrecio[]>([]);
  errorHistorial = signal<string | null>(null);

  verPrecios(proveedor: Proveedor): void {
    this.proveedorPrecios.set(proveedor);
    this.historial.set([]);
    this.libroComparado.set(null);
    this.errorHistorial.set(null);
    this.cargandoHistorial.set(true);
    this.proveedoresService.historialPrecios({ proveedorId: proveedor.id }).subscribe({
      next: (filas) => {
        this.historial.set(filas);
        this.cargandoHistorial.set(false);
      },
      error: () => {
        this.errorHistorial.set('No se pudo cargar el historial.');
        this.cargandoHistorial.set(false);
      },
    });
  }

  comparar(libro: ResumenLibro): void {
    this.libroComparado.set(libro);
    this.comparativa.set([]);
    this.proveedoresService.historialPrecios({ libroId: libro.libroId }).subscribe({
      next: (filas) => this.comparativa.set(ultimoPorProveedor(filas)),
      error: () => this.errorHistorial.set('No se pudo cargar la comparación.'),
    });
  }

  historialDeLibro(libroId: string): HistorialPrecio[] {
    return this.historial().filter((f) => f.libroId === libroId);
  }

  cerrarPrecios(): void {
    this.proveedorPrecios.set(null);
  }

  mostrarForm = signal(false);
  editando = signal<Proveedor | null>(null);
  aEliminar = signal<Proveedor | null>(null);
  errorMensaje = signal<string | null>(null);

  form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    contactoNombre: [''],
    email: [''],
    telefono: [''],
    condicionesComerciales: [''],
  });

  readonly pestanas: Pestana[] = [
    { etiqueta: 'Proveedores', ruta: '/proveedores' },
    { etiqueta: 'Pedidos de compra', ruta: '/proveedores/pedidos' },
  ];

  columnas: DataTableColumn<Proveedor>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'contactoNombre', label: 'Contacto' },
    { key: 'email', label: 'Email' },
    { key: 'telefono', label: 'Teléfono' },
  ];

  constructor() {
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    this.proveedoresService.listarProveedores().subscribe({
      next: (data) => {
        this.proveedores.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onSearch(valor: string): void {
    this.busqueda.set(valor);
  }

  abrirCrear(): void {
    this.editando.set(null);
    this.form.reset({
      nombre: '',
      contactoNombre: '',
      email: '',
      telefono: '',
      condicionesComerciales: '',
    });
    this.mostrarForm.set(true);
  }

  abrirEditar(proveedor: Proveedor): void {
    this.editando.set(proveedor);
    this.form.reset({
      nombre: proveedor.nombre,
      contactoNombre: proveedor.contactoNombre ?? '',
      email: proveedor.email ?? '',
      telefono: proveedor.telefono ?? '',
      condicionesComerciales: proveedor.condicionesComerciales ?? '',
    });
    this.mostrarForm.set(true);
  }

  cerrarForm(): void {
    this.mostrarForm.set(false);
    this.errorMensaje.set(null);
  }

  guardar(): void {
    if (this.form.invalid) return;

    const valores = this.form.getRawValue();
    const payload = {
      nombre: valores.nombre,
      contactoNombre: valores.contactoNombre || undefined,
      email: valores.email || undefined,
      telefono: valores.telefono || undefined,
      condicionesComerciales: valores.condicionesComerciales || undefined,
    };

    const edicion = this.editando();
    const peticion = edicion
      ? this.proveedoresService.actualizarProveedor(edicion.id, payload)
      : this.proveedoresService.crearProveedor(payload);

    peticion.subscribe({
      next: (proveedor) => {
        if (edicion) {
          this.proveedores.update((actuales) =>
            actuales.map((p) => (p.id === proveedor.id ? proveedor : p)),
          );
        } else {
          this.proveedores.update((actuales) => [...actuales, proveedor]);
        }
        this.cerrarForm();
      },
      error: () => this.errorMensaje.set('No se pudo guardar el proveedor.'),
    });
  }

  pedirEliminar(proveedor: Proveedor): void {
    this.aEliminar.set(proveedor);
  }

  confirmarEliminar(): void {
    const proveedor = this.aEliminar();
    if (!proveedor) return;

    this.proveedoresService.eliminarProveedor(proveedor.id).subscribe(() => {
      this.proveedores.update((actuales) => actuales.filter((p) => p.id !== proveedor.id));
      this.aEliminar.set(null);
    });
  }

  cancelarEliminar(): void {
    this.aEliminar.set(null);
  }
}
