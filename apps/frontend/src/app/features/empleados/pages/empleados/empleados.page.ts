import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { EmpleadosService } from '@domain/empleados/empleados.service';
import { Empleado } from '@domain/empleados/empleado.model';
import { AYUDA_CONTRASENA, contrasenaSegura } from '@shared/utils/contrasena';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-empleados',
  imports: [
    ReactiveFormsModule,
    DataTableComponent,
    SearchInputComponent,
    PageHeaderComponent,
    DialogComponent,
  ],
  templateUrl: './empleados.page.html',
  styleUrl: './empleados.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmpleadosPage {
  readonly ayudaContrasena = AYUDA_CONTRASENA;
  private readonly fb = inject(FormBuilder);
  private readonly empleadosService = inject(EmpleadosService);

  empleados = signal<Empleado[]>([]);
  busqueda = signal('');
  loadingEmpleados = signal(true);

  empleadosFiltrados = computed(() => {
    const termino = normalizar(this.busqueda());
    if (!termino) return this.empleados();
    return this.empleados().filter(
      (e) => normalizar(e.nombre).includes(termino) || normalizar(e.usuario).includes(termino),
    );
  });
  mostrarForm = signal(false);
  nuevoEmpleadoError = signal<string | null>(null);
  creandoEmpleado = signal(false);

  nuevoEmpleadoForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    usuario: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, contrasenaSegura]],
    rol: ['cajero' as 'cajero' | 'admin', [Validators.required]],
  });

  editando = signal<Empleado | null>(null);
  editarError = signal<string | null>(null);
  guardandoEdicion = signal(false);

  editarForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    rol: ['cajero' as 'cajero' | 'admin', [Validators.required]],
  });

  columnasEmpleados: DataTableColumn<Empleado>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'usuario', label: 'Usuario' },
    { key: 'rol', label: 'Rol' },
    {
      key: 'activo',
      label: 'Estado',
      formatter: (value) => (value ? 'Activo' : 'Desactivado'),
    },
  ];

  constructor() {
    this.empleadosService.listar().subscribe({
      next: (data) => {
        this.empleados.set(data);
        this.loadingEmpleados.set(false);
      },
      error: () => this.loadingEmpleados.set(false),
    });
  }

  abrirCrear(): void {
    this.nuevoEmpleadoForm.reset({ nombre: '', usuario: '', password: '', rol: 'cajero' });
    this.nuevoEmpleadoError.set(null);
    this.mostrarForm.set(true);
  }

  cerrarForm(): void {
    this.mostrarForm.set(false);
  }

  crearEmpleado(): void {
    if (this.nuevoEmpleadoForm.invalid) return;

    this.creandoEmpleado.set(true);
    this.nuevoEmpleadoError.set(null);

    this.empleadosService.crear(this.nuevoEmpleadoForm.getRawValue()).subscribe({
      next: (empleado) => {
        this.empleados.update((actuales) => [...actuales, empleado]);
        this.creandoEmpleado.set(false);
        this.nuevoEmpleadoForm.reset({ nombre: '', usuario: '', password: '', rol: 'cajero' });
        this.mostrarForm.set(false);
      },
      error: (err) => {
        this.creandoEmpleado.set(false);
        this.nuevoEmpleadoError.set(err?.error?.message ?? 'No se pudo crear el empleado.');
      },
    });
  }

  onSearch(valor: string): void {
    this.busqueda.set(valor);
  }

  abrirEditar(empleado: Empleado): void {
    this.editando.set(empleado);
    this.editarError.set(null);
    this.editarForm.reset({ nombre: empleado.nombre, rol: empleado.rol });
  }

  cerrarEditar(): void {
    this.editando.set(null);
  }

  guardarEdicion(): void {
    const empleado = this.editando();
    if (!empleado || this.editarForm.invalid) return;

    this.guardandoEdicion.set(true);
    this.editarError.set(null);

    this.empleadosService.actualizar(empleado.id, this.editarForm.getRawValue()).subscribe({
      next: (actualizado) => {
        this.empleados.update((actuales) =>
          actuales.map((e) => (e.id === actualizado.id ? actualizado : e)),
        );
        this.guardandoEdicion.set(false);
        this.cerrarEditar();
      },
      error: (err) => {
        this.guardandoEdicion.set(false);
        this.editarError.set(err?.error?.message ?? 'No se pudo guardar los cambios.');
      },
    });
  }

  toggleActivo(empleado: Empleado): void {
    this.empleadosService
      .actualizar(empleado.id, { activo: !empleado.activo })
      .subscribe((actualizado) => {
        this.empleados.update((actuales) =>
          actuales.map((e) => (e.id === actualizado.id ? actualizado : e)),
        );
      });
  }
}
