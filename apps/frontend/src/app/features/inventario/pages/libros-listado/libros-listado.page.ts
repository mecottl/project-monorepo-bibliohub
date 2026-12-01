import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { CambioOrden, DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { PaginationComponent } from '@shared/ui/pagination/pagination.component';
import { EmptyStateComponent } from '@shared/ui/empty-state/empty-state.component';
import { ListaSkeletonComponent } from '@shared/ui/skeleton/lista-skeleton.component';
import { ConfirmModalComponent } from '@shared/ui/confirm-modal/confirm-modal.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { SectionTabsComponent, Pestana } from '@shared/ui/section-tabs/section-tabs.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { ToastService } from '@core/toast/toast.service';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { Categoria, Editorial, Libro, LibroAutor } from '@domain/catalogo/catalogo.model';
import { InventarioService } from '../../services/inventario.service';
import { imprimirEtiquetas } from '@shared/utils/etiquetas';
import { categoriaSugerida, coincidirPorNombre, normalizarIsbn } from '@shared/utils/isbn';
import { MovimientoInventario, TipoMovimiento } from '../../models/movimiento.model';

const TIPOS_VALIDOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANO_MAXIMO = 2 * 1024 * 1024;

interface OpcionTipoMovimiento {
  valor: TipoMovimiento;
  titulo: string;
  simbolo: string;
  detalle: string;
}

const TIPOS_MOVIMIENTO: OpcionTipoMovimiento[] = [
  { valor: 'entrada', titulo: 'Entrada', simbolo: '+', detalle: 'Llegan libros' },
  { valor: 'salida', titulo: 'Salida', simbolo: '−', detalle: 'Salen libros' },
  { valor: 'ajuste', titulo: 'Ajuste', simbolo: '±', detalle: 'Corregir conteo' },
];

const MOTIVOS_MOVIMIENTO: Record<TipoMovimiento, string[]> = {
  entrada: ['Compra a proveedor', 'Devolución de cliente', 'Reposición'],
  salida: ['Dañado', 'Merma', 'Devolución a proveedor', 'Extravío'],
  ajuste: ['Conteo físico', 'Corrección de captura'],
};

function cantidadNoCero(control: { value: number | null }): Record<string, boolean> | null {
  return !control.value ? { cero: true } : null;
}

@Component({
  selector: 'app-libros-listado',
  imports: [
    RouterLink,
    DataTableComponent,
    SearchInputComponent,
    PaginationComponent,
    EmptyStateComponent,
    ListaSkeletonComponent,
    ConfirmModalComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    DialogComponent,
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
  ],
  templateUrl: './libros-listado.page.html',
  styleUrl: './libros-listado.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibrosListadoPage {
  private readonly catalogoService = inject(CatalogoService);
  private readonly inventarioService = inject(InventarioService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthService);
  private readonly buscador = viewChild(SearchInputComponent);

  readonly pestanas: Pestana[] = [
    { etiqueta: 'Libros', ruta: '/inventario' },
    { etiqueta: 'Catálogo', ruta: '/inventario/catalogo' },
  ];

  libros = signal<Libro[]>([]);
  total = signal(0);
  page = signal(1);
  readonly limit = 10;
  titulo = signal('');
  loading = signal(false);
  libroAEliminar = signal<Libro | null>(null);
  // Filtro que llega desde el dashboard (?stockBajo=1) y orden elegido en los encabezados (en el servidor).
  soloStockBajo = signal(this.route.snapshot.queryParamMap.get('stockBajo') === '1');
  orden = signal<CambioOrden<Libro> | null>(null);

  columns: DataTableColumn<Libro>[] = [
    { key: 'imagenUrl', label: 'Portada', image: true },
    { key: 'titulo', label: 'Título' },
    { key: 'isbn', label: 'ISBN' },
    {
      key: 'libroAutores',
      label: 'Autor',
      sortable: false,
      formatter: (value) => {
        const autores = (value as LibroAutor[] | undefined) ?? [];
        const nombres = autores
          .map((la) => la.autor?.nombre)
          .filter((nombre): nombre is string => !!nombre);
        return nombres.length ? nombres.join(', ') : '—';
      },
    },
    {
      key: 'stockActual',
      label: 'Stock',
      align: 'right',
      cellClass: (value, row) => (Number(value) <= row.stockMinimo ? 'cell-danger' : ''),
    },
    {
      key: 'precioVenta',
      label: 'Precio',
      align: 'right',
      formatter: (value) => `$${Number(value).toFixed(2)}`,
    },
  ];

  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.limit)));

  eliminarMensaje = computed(
    () =>
      `¿Eliminar "${this.libroAEliminar()?.titulo ?? ''}"? Si tiene ventas asociadas, se dará de baja en vez de borrarse.`,
  );

  // --- Etiquetas de precio: la selección se conserva al cambiar de página ---
  etiquetasSel = signal<ReadonlyMap<string, Libro>>(new Map());

  estaEnEtiquetas(libro: Libro): boolean {
    return this.etiquetasSel().has(libro.id);
  }

  alternarEtiqueta(libro: Libro): void {
    this.etiquetasSel.update((actual) => {
      const nuevo = new Map(actual);
      if (!nuevo.delete(libro.id)) nuevo.set(libro.id, libro);
      return nuevo;
    });
  }

  imprimirEtiquetasSeleccion(): void {
    const libros = [...this.etiquetasSel().values()];
    const ok = imprimirEtiquetas(
      libros.map((l) => ({ titulo: l.titulo, isbn: l.isbn, precio: Number(l.precioVenta) })),
    );
    if (!ok)
      this.toast.error(
        'El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes.',
      );
  }

  limpiarEtiquetas(): void {
    this.etiquetasSel.set(new Map());
  }

  // --- Alta rápida por ISBN / lector de código de barras ---
  consultandoIsbn = signal(false);
  avisoIsbn = signal<string | null>(null);
  isbnExistente = signal<{ id: string; titulo: string; stockActual: number } | null>(null);
  autoresSugeridos = signal<string[]>([]);
  portadaUrlSugerida = signal<string | null>(null);
  editorialSugerida = signal<string | null>(null);

  private limpiarSugerenciasIsbn(): void {
    this.avisoIsbn.set(null);
    this.isbnExistente.set(null);
    this.autoresSugeridos.set([]);
    this.portadaUrlSugerida.set(null);
    this.editorialSugerida.set(null);
  }

  consultarIsbn(): void {
    const isbn = normalizarIsbn(this.libroForm.controls.isbn.value);
    this.limpiarSugerenciasIsbn();
    if (!isbn) {
      this.avisoIsbn.set('Escribe un ISBN válido de 10 o 13 dígitos.');
      return;
    }
    this.libroForm.controls.isbn.setValue(isbn);
    this.consultandoIsbn.set(true);
    this.catalogoService.consultarIsbn(isbn).subscribe({
      next: (r) => {
        this.consultandoIsbn.set(false);
        if (r.existente) {
          this.isbnExistente.set(r.existente);
          return;
        }
        const datos = r.metadatos;
        if (!datos) {
          this.avisoIsbn.set('No se encontraron datos para este ISBN. Captúralos a mano.');
          return;
        }
        const editorial = coincidirPorNombre(datos.editorial, this.editoriales());
        const categoria = categoriaSugerida(datos.categorias, this.categorias());
        this.libroForm.patchValue({
          titulo: datos.titulo,
          sinopsis: (datos.sinopsis ?? '').slice(0, 2000),
          editorialId: editorial?.id ?? '',
          categoriaId: categoria?.id ?? '',
        });
        this.autoresSugeridos.set(datos.autores);
        this.editorialSugerida.set(!editorial && datos.editorial ? datos.editorial : null);
        if (datos.portadaUrl && !this.portadaFile()) {
          this.portadaUrlSugerida.set(datos.portadaUrl);
          this.portadaPreviewUrl.set(datos.portadaUrl);
        }
        this.avisoIsbn.set(
          `Datos de ${datos.fuente === 'google_books' ? 'Google Books' : 'Open Library'}. Revísalos antes de guardar.`,
        );
      },
      error: (err: HttpErrorResponse) => {
        this.consultandoIsbn.set(false);
        this.avisoIsbn.set(
          err.status === 400
            ? 'El ISBN debe tener 10 o 13 dígitos.'
            : 'No se pudo consultar el servicio de ISBN. Captura los datos a mano.',
        );
      },
    });
  }

  crearEditorialSugerida(): void {
    const nombre = this.editorialSugerida();
    if (!nombre) return;
    this.catalogoService.crearEditorial({ nombre } as never).subscribe({
      next: (editorial) => {
        this.editoriales.update((lista) => [...lista, editorial]);
        this.libroForm.controls.editorialId.setValue(editorial.id);
        this.editorialSugerida.set(null);
      },
      error: () => this.avisoIsbn.set('No se pudo crear la editorial; elige una de la lista.'),
    });
  }

  abrirExistente(accion: 'editar' | 'stock'): void {
    const existente = this.isbnExistente();
    if (!existente) return;
    this.catalogoService.obtenerLibro(existente.id).subscribe((libro) => {
      if (accion === 'stock') this.abrirMovimiento(libro);
      else this.abrirEditarLibro(libro);
    });
  }

  // Lector de código de barras (teclado HID): teclea el ISBN y cierra con Enter.
  alEscanear(texto: string): void {
    const isbn = normalizarIsbn(texto);
    if (!isbn) {
      this.onSearch(texto);
      return;
    }
    this.catalogoService.buscarLibros({ isbn, limit: 1 }).subscribe({
      next: (res) => {
        this.buscador()?.clear();
        const libro = res.data[0];
        if (libro) {
          if (this.auth.isCajero()) void this.router.navigate(['/libro', libro.id]);
          else this.abrirMovimiento(libro);
        } else if (!this.auth.isCajero()) {
          this.abrirCrearLibro();
          this.libroForm.patchValue({ isbn });
          this.consultarIsbn();
        } else {
          this.toast.error('No hay un libro con ese ISBN en el inventario.');
        }
      },
      error: () => this.toast.error('No se pudo buscar el ISBN.'),
    });
  }

  // --- Crear/editar libro (modal) ---
  mostrarFormLibro = signal(false);
  editandoLibro = signal<Libro | null>(null);
  guardandoLibro = signal(false);
  errorLibro = signal<string | null>(null);
  editoriales = signal<Editorial[]>([]);
  categorias = signal<Categoria[]>([]);
  portadaFile = signal<File | null>(null);
  portadaPreviewUrl = signal<string | null>(null);

  libroForm = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.minLength(2)]],
    isbn: ['', [Validators.required, Validators.minLength(10)]],
    sinopsis: ['', [Validators.maxLength(2000)]],
    precioVenta: [0, [Validators.required, Validators.min(0)]],
    precioCosto: [0, [Validators.required, Validators.min(0)]],
    stockActual: [0, [Validators.required, Validators.min(0)]],
    stockMinimo: [5, [Validators.required, Validators.min(0)]],
    editorialId: ['', Validators.required],
    categoriaId: ['', Validators.required],
  });

  // --- Movimiento de inventario (modal) ---
  readonly tiposMovimiento = TIPOS_MOVIMIENTO;
  movimientoLibro = signal<Libro | null>(null);
  movimientos = signal<MovimientoInventario[]>([]);
  cargandoMovimientos = signal(false);
  guardandoMovimiento = signal(false);
  errorMovimiento = signal<string | null>(null);

  movimientoForm = this.fb.nonNullable.group({
    tipo: this.fb.nonNullable.control<TipoMovimiento>('entrada', Validators.required),
    cantidad: this.fb.nonNullable.control(1, [Validators.required, cantidadNoCero]),
    motivo: [''],
  });

  private valoresMovimiento = toSignal(
    this.movimientoForm.valueChanges.pipe(startWith(this.movimientoForm.getRawValue())),
    { initialValue: this.movimientoForm.getRawValue() },
  );

  tipoMovimiento = computed(() => this.valoresMovimiento().tipo ?? 'entrada');
  motivosSugeridos = computed(() => MOTIVOS_MOVIMIENTO[this.tipoMovimiento()]);

  deltaMovimiento = computed(() => {
    const cantidad = Number(this.valoresMovimiento().cantidad) || 0;
    const tipo = this.tipoMovimiento();
    return tipo === 'salida'
      ? -Math.abs(cantidad)
      : tipo === 'entrada'
        ? Math.abs(cantidad)
        : cantidad;
  });

  stockResultante = computed(
    () => (this.movimientoLibro()?.stockActual ?? 0) + this.deltaMovimiento(),
  );
  stockNegativo = computed(() => this.stockResultante() < 0);
  bajoMinimo = computed(() => {
    const libro = this.movimientoLibro();
    return !!libro && !this.stockNegativo() && this.stockResultante() <= libro.stockMinimo;
  });

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.catalogoService
      .buscarLibros({
        titulo: this.titulo(),
        stockBajo: this.soloStockBajo() || undefined,
        orden: this.orden()?.key as 'titulo' | 'isbn' | 'stockActual' | 'precioVenta' | undefined,
        direccion: this.orden() ? (this.orden()!.direccion === 'asc' ? 'ASC' : 'DESC') : undefined,
        page: this.page(),
        limit: this.limit,
      })
      .subscribe({
        next: (res) => {
          this.libros.set(res.data);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onSearch(valor: string): void {
    this.titulo.set(valor);
    this.page.set(1);
    this.cargar();
  }

  onOrden(cambio: CambioOrden<Libro> | null): void {
    this.orden.set(cambio);
    this.page.set(1);
    this.cargar();
  }

  alternarStockBajo(): void {
    this.soloStockBajo.update((v) => !v);
    this.page.set(1);
    // Se refleja en la URL para poder compartir/recargar la vista filtrada.
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { stockBajo: this.soloStockBajo() ? 1 : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.cargar();
  }

  onPageChange(nuevaPagina: number): void {
    this.page.set(nuevaPagina);
    this.cargar();
  }

  onRowClick(libro: Libro): void {
    if (this.auth.isCajero()) {
      this.router.navigate(['/libro', libro.id]);
      return;
    }
    this.abrirEditarLibro(libro);
  }

  pedirEliminar(libro: Libro): void {
    this.libroAEliminar.set(libro);
  }

  confirmarEliminar(): void {
    const libro = this.libroAEliminar();
    if (!libro) return;

    this.catalogoService.eliminarLibro(libro.id).subscribe(() => {
      this.libroAEliminar.set(null);
      this.cargar();
    });
  }

  cancelarEliminar(): void {
    this.libroAEliminar.set(null);
  }

  // --- Crear/editar libro ---

  abrirCrearLibro(): void {
    this.limpiarSugerenciasIsbn();
    this.editandoLibro.set(null);
    this.errorLibro.set(null);
    this.portadaFile.set(null);
    this.portadaPreviewUrl.set(null);
    this.libroForm.reset({
      titulo: '',
      isbn: '',
      sinopsis: '',
      precioVenta: 0,
      precioCosto: 0,
      stockActual: 0,
      stockMinimo: 5,
      editorialId: '',
      categoriaId: '',
    });
    this.libroForm.controls.isbn.enable();
    this.libroForm.controls.stockActual.enable();
    this.cargarEditorialesYCategorias();
    this.mostrarFormLibro.set(true);
  }

  abrirEditarLibro(libro: Libro): void {
    this.limpiarSugerenciasIsbn();
    this.editandoLibro.set(libro);
    this.errorLibro.set(null);
    this.portadaFile.set(null);
    this.portadaPreviewUrl.set(libro.imagenUrl);
    this.libroForm.reset({
      titulo: libro.titulo,
      isbn: libro.isbn,
      sinopsis: libro.sinopsis ?? '',
      precioVenta: libro.precioVenta,
      precioCosto: libro.precioCosto,
      stockActual: libro.stockActual,
      stockMinimo: libro.stockMinimo,
      editorialId: libro.editorialId,
      categoriaId: libro.categoriaId,
    });
    this.libroForm.controls.isbn.disable();
    this.libroForm.controls.stockActual.disable();
    this.cargarEditorialesYCategorias();
    this.mostrarFormLibro.set(true);
  }

  private cargarEditorialesYCategorias(): void {
    this.catalogoService.listarEditoriales().subscribe((data) => this.editoriales.set(data));
    this.catalogoService.listarCategorias().subscribe((data) => this.categorias.set(data));
  }

  cerrarFormLibro(): void {
    this.mostrarFormLibro.set(false);
    this.errorLibro.set(null);
  }

  onPortadaSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;

    if (!TIPOS_VALIDOS.includes(archivo.type)) {
      this.errorLibro.set('La portada debe ser una imagen JPG, PNG o WEBP.');
      input.value = '';
      return;
    }

    if (archivo.size > TAMANO_MAXIMO) {
      this.errorLibro.set('La portada no debe superar 2MB.');
      input.value = '';
      return;
    }

    this.portadaUrlSugerida.set(null);
    const anterior = this.portadaFile() ? this.portadaPreviewUrl() : null;
    if (anterior) URL.revokeObjectURL(anterior);

    this.errorLibro.set(null);
    this.portadaFile.set(archivo);
    this.portadaPreviewUrl.set(URL.createObjectURL(archivo));
  }

  guardarLibro(): void {
    if (this.libroForm.invalid) {
      this.libroForm.markAllAsTouched();
      return;
    }

    this.guardandoLibro.set(true);
    this.errorLibro.set(null);
    // Los `numeric` de Postgres llegan como string desde la API; si el usuario no
    // toca el campo, el control conserva ese string y el DTO lo rechaza.
    const valores = {
      ...this.libroForm.getRawValue(),
      precioVenta: Number(this.libroForm.controls.precioVenta.value),
      precioCosto: Number(this.libroForm.controls.precioCosto.value),
    };

    const edicion = this.editandoLibro();
    // En edición isbn no es editable (UpdateLibroDto lo prohíbe) y el stock solo
    // se ajusta vía "Movimiento" — getRawValue() incluye ambos aunque estén deshabilitados.
    const { isbn: _isbn, stockActual: _stockActual, ...cambios } = valores;

    const peticion = edicion
      ? this.catalogoService.actualizarLibro(edicion.id, cambios)
      : this.catalogoService.crearLibro({
          ...valores,
          autoresNombres: this.autoresSugeridos().length ? this.autoresSugeridos() : undefined,
        });

    peticion.subscribe({
      next: (libro) => this.subirPortadaSiHay(libro.id),
      error: (err: HttpErrorResponse) => {
        this.guardandoLibro.set(false);
        this.errorLibro.set(
          err.status === 409 ? 'Ya existe un libro con ese ISBN.' : 'No se pudo guardar el libro.',
        );
      },
    });
  }

  private subirPortadaSiHay(id: string): void {
    const archivo = this.portadaFile();
    const urlSugerida = this.portadaUrlSugerida();
    if (!archivo && urlSugerida && !this.editandoLibro()) {
      // La portada sugerida se descarga al almacenamiento propio; si falla, el libro ya está guardado.
      this.catalogoService.portadaDesdeUrl(id, urlSugerida).subscribe({
        next: () => this.terminarGuardado(),
        error: () => {
          this.terminarGuardado();
          this.toast.error('El libro se guardó, pero no se pudo descargar la portada sugerida.');
        },
      });
      return;
    }
    if (!archivo) {
      this.guardandoLibro.set(false);
      this.cerrarFormLibro();
      this.cargar();
      return;
    }

    this.catalogoService.subirPortada(id, archivo).subscribe({
      next: () => {
        this.guardandoLibro.set(false);
        this.cerrarFormLibro();
        this.cargar();
      },
      error: () => {
        this.guardandoLibro.set(false);
        this.errorLibro.set(
          'El libro se guardó, pero no se pudo subir la portada. Puedes intentarlo de nuevo desde "Editar".',
        );
      },
    });
  }

  private terminarGuardado(): void {
    this.guardandoLibro.set(false);
    this.cerrarFormLibro();
    this.cargar();
  }

  // --- Movimiento de inventario ---

  abrirMovimiento(libro: Libro): void {
    this.movimientoLibro.set(libro);
    this.errorMovimiento.set(null);
    this.movimientoForm.reset({ tipo: 'entrada', cantidad: 1, motivo: '' });
    this.cargarMovimientos(libro.id);
    this.mostrarFormLibro.set(false);
  }

  cerrarMovimiento(): void {
    this.movimientoLibro.set(null);
  }

  private cargarMovimientos(libroId: string): void {
    this.cargandoMovimientos.set(true);
    this.inventarioService.buscarMovimientos({ libroId, limit: 6 }).subscribe({
      next: (res) => {
        this.movimientos.set(res.data);
        this.cargandoMovimientos.set(false);
      },
      error: () => this.cargandoMovimientos.set(false),
    });
  }

  elegirTipoMovimiento(tipo: TipoMovimiento): void {
    this.movimientoForm.controls.tipo.setValue(tipo);
    this.movimientoForm.controls.cantidad.setValue(
      Math.abs(this.movimientoForm.controls.cantidad.value) || 1,
    );
    this.movimientoForm.controls.motivo.setValue('');
  }

  cambiarCantidadMovimiento(paso: number): void {
    const actual = Number(this.movimientoForm.controls.cantidad.value) || 0;
    let siguiente = actual + paso;
    // Entrada/salida solo piden la magnitud; el ajuste puede ser negativo (sin pasar por 0).
    if (this.tipoMovimiento() !== 'ajuste') siguiente = Math.max(1, siguiente);
    else if (siguiente === 0) siguiente = paso > 0 ? 1 : -1;
    this.movimientoForm.controls.cantidad.setValue(siguiente);
  }

  usarMotivoMovimiento(motivo: string): void {
    this.movimientoForm.controls.motivo.setValue(motivo);
  }

  guardarMovimiento(): void {
    const libro = this.movimientoLibro();
    if (this.movimientoForm.invalid || !libro || this.stockNegativo()) {
      this.movimientoForm.markAllAsTouched();
      return;
    }

    this.guardandoMovimiento.set(true);
    this.errorMovimiento.set(null);

    const { tipo, motivo } = this.movimientoForm.getRawValue();
    this.inventarioService
      .registrarMovimiento({
        libroId: libro.id,
        tipo,
        cantidad: this.deltaMovimiento(),
        motivo: motivo.trim() || undefined,
      })
      .subscribe({
        next: (mov) => {
          this.guardandoMovimiento.set(false);
          this.toast.exito(`Stock actualizado: ${mov.stockAnterior} → ${mov.stockNuevo}`);
          this.movimientoForm.patchValue({ cantidad: 1, motivo: '' });
          this.movimientoLibro.set({ ...libro, stockActual: mov.stockNuevo });
          this.cargarMovimientos(libro.id);
          this.cargar();
        },
        error: (err: HttpErrorResponse) => {
          this.guardandoMovimiento.set(false);
          this.errorMovimiento.set(
            err.status === 400
              ? (err.error?.message ?? 'Movimiento inválido: revisa el tipo y la cantidad.')
              : 'No se pudo registrar el movimiento.',
          );
        },
      });
  }
}
