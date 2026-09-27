import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { KodamaAvatarComponent } from '@shared/ui/kodama-avatar/kodama-avatar.component';
import { ClientesService } from '@domain/clientes/clientes.service';
import { Cliente, TipoAjustePuntos } from '@domain/clientes/cliente.model';

const MOTIVOS_AJUSTE: Record<TipoAjustePuntos, string[]> = {
  ganado: ['Bono de bienvenida', 'Compensación por queja', 'Promoción especial'],
  canjeado: ['Corrección de captura', 'Ajuste administrativo'],
};

@Component({
  selector: 'app-clientes-listado',
  imports: [
    DataTableComponent,
    SearchInputComponent,
    PaginationComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    DialogComponent,
    KodamaAvatarComponent,
    ReactiveFormsModule,
    DatePipe,
  ],
  templateUrl: './clientes-listado.page.html',
  styleUrl: './clientes-listado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientesListadoPage {
  private readonly clientesService = inject(ClientesService);
  private readonly fb = inject(FormBuilder);

  clientes = signal<Cliente[]>([]);
  total = signal(0);
  page = signal(1);
  readonly limit = 10;
  busqueda = signal('');
  loading = signal(false);

  columns: DataTableColumn<Cliente>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'telefono', label: 'Teléfono' },
    {
      key: 'email',
      label: 'Email',
      formatter: (value) => (value as string | null) ?? '—',
    },
    {
      key: 'cuentaActiva',
      label: 'Cuenta',
      formatter: (value) => (value ? 'Activa' : 'Inactiva'),
      cellClass: (value) => (value ? '' : 'cell-danger'),
    },
    {
      key: 'puntosSaldo',
      label: 'Puntos',
      align: 'right',
    },
  ];

  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.limit)));

  // --- Editar cliente (modal) ---
  editando = signal<Cliente | null>(null);
  guardandoEdicion = signal(false);
  errorEdicion = signal<string | null>(null);

  editarForm = this.fb.nonNullable.group({
    // Sin required: un cliente puede existir "solo teléfono" (creado desde
    // una venta) todavía sin nombre. minLength no valida valores vacíos, así
    // que solo aplica si sí se escribe algo.
    nombre: ['', [Validators.minLength(2)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9]{10}$/)]],
    email: ['', [Validators.email]],
    cuentaActiva: [true],
  });

  // --- Ajustar puntos (modal) ---
  ajustando = signal<Cliente | null>(null);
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

  saldoResultante = computed(() => (this.ajustando()?.puntosSaldo ?? 0) + this.deltaAjuste());
  saldoNegativo = computed(() => this.saldoResultante() < 0);

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.clientesService
      .buscarClientes({ busqueda: this.busqueda(), page: this.page(), limit: this.limit })
      .subscribe({
        next: (res) => {
          this.clientes.set(res.data);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSearch(valor: string): void {
    this.busqueda.set(valor);
    this.page.set(1);
    this.cargar();
  }

  onPageChange(nuevaPagina: number): void {
    this.page.set(nuevaPagina);
    this.cargar();
  }

  // --- Editar cliente ---

  abrirEditar(cliente: Cliente): void {
    this.editando.set(cliente);
    this.errorEdicion.set(null);
    this.editarForm.reset({
      nombre: cliente.nombre ?? '',
      telefono: cliente.telefono,
      email: cliente.email ?? '',
      cuentaActiva: cliente.cuentaActiva,
    });
  }

  cerrarEditar(): void {
    this.editando.set(null);
  }

  guardarEdicion(): void {
    const cliente = this.editando();
    if (!cliente || this.editarForm.invalid) {
      this.editarForm.markAllAsTouched();
      return;
    }

    this.guardandoEdicion.set(true);
    this.errorEdicion.set(null);
    const { nombre, telefono, email, cuentaActiva } = this.editarForm.getRawValue();

    this.clientesService
      .actualizarCliente(cliente.id, {
        nombre: nombre || null,
        telefono,
        email: email || undefined,
        cuentaActiva,
      })
      .subscribe({
        next: (actualizado) => {
          this.clientes.update((actuales) =>
            actuales.map((c) => (c.id === actualizado.id ? actualizado : c)),
          );
          this.guardandoEdicion.set(false);
          this.cerrarEditar();
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoEdicion.set(false);
          this.errorEdicion.set(this.extraerMensajeError(err, 'No se pudo guardar el cliente.'));
        },
      });
  }

  // --- Ajustar puntos ---

  abrirAjuste(cliente: Cliente): void {
    this.ajustando.set(cliente);
    this.errorAjuste.set(null);
    this.ajusteForm.reset({ tipo: 'ganado', puntos: 1, concepto: '' });
  }

  cerrarAjuste(): void {
    this.ajustando.set(null);
  }

  elegirTipoAjuste(tipo: TipoAjustePuntos): void {
    this.ajusteForm.controls.tipo.setValue(tipo);
    this.ajusteForm.controls.puntos.setValue(Math.abs(this.ajusteForm.controls.puntos.value) || 1);
    this.ajusteForm.controls.concepto.setValue('');
  }

  cambiarCantidadAjuste(paso: number): void {
    const actual = Number(this.ajusteForm.controls.puntos.value) || 0;
    this.ajusteForm.controls.puntos.setValue(Math.max(1, actual + paso));
  }

  usarMotivoAjuste(motivo: string): void {
    this.ajusteForm.controls.concepto.setValue(motivo);
  }

  ajustarPuntos(): void {
    const cliente = this.ajustando();
    if (!cliente || this.ajusteForm.invalid || this.saldoNegativo()) {
      this.ajusteForm.markAllAsTouched();
      return;
    }

    this.guardandoAjuste.set(true);
    this.errorAjuste.set(null);
    const { tipo, puntos, concepto } = this.ajusteForm.getRawValue();

    this.clientesService
      .ajustarPuntos(cliente.id, { tipo, puntos, concepto: concepto || undefined })
      .subscribe({
        next: (actualizado) => {
          this.clientes.update((actuales) =>
            actuales.map((c) => (c.id === actualizado.id ? actualizado : c)),
          );
          this.guardandoAjuste.set(false);
          this.cerrarAjuste();
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoAjuste.set(false);
          this.errorAjuste.set(
            this.extraerMensajeError(err, 'No se pudo ajustar el saldo de puntos.'),
          );
        },
      });
  }

  private extraerMensajeError(err: HttpErrorResponse, porDefecto: string): string {
    const mensaje = err.error?.message;
    if (Array.isArray(mensaje)) return mensaje[0] ?? porDefecto;
    return typeof mensaje === 'string' ? mensaje : porDefecto;
  }
}
