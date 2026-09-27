import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { SearchInputComponent } from '@shared/ui/search-input/search-input.component';
import { ConfirmModalComponent } from '@shared/ui/confirm-modal/confirm-modal.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { SectionTabsComponent, Pestana } from '@shared/ui/section-tabs/section-tabs.component';
import { DialogComponent } from '@shared/ui/dialog/dialog.component';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { Autor, Categoria, Editorial } from '@domain/catalogo/catalogo.model';

type Tab = 'autores' | 'editoriales' | 'categorias';

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-catalogo-admin',
  imports: [
    ReactiveFormsModule,
    DataTableComponent,
    SearchInputComponent,
    ConfirmModalComponent,
    PageHeaderComponent,
    SectionTabsComponent,
    DialogComponent,
  ],
  templateUrl: './catalogo-admin.page.html',
  styleUrl: './catalogo-admin.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoAdminPage {
  private readonly catalogoService = inject(CatalogoService);
  private readonly fb = inject(FormBuilder);

  readonly pestanasNav: Pestana[] = [
    { etiqueta: 'Libros', ruta: '/inventario' },
    { etiqueta: 'Catálogo', ruta: '/inventario/catalogo' },
  ];
  readonly pestanasTab: Pestana[] = [
    { etiqueta: 'Autores', valor: 'autores' },
    { etiqueta: 'Editoriales', valor: 'editoriales' },
    { etiqueta: 'Categorías', valor: 'categorias' },
  ];

  tab = signal<Tab>('autores');
  mostrarForm = signal(false);
  tituloForm = computed(
    () =>
      ({ autores: 'Nuevo autor', editoriales: 'Nueva editorial', categorias: 'Nueva categoría' })[
        this.tab()
      ],
  );

  autores = signal<Autor[]>([]);
  editoriales = signal<Editorial[]>([]);
  categorias = signal<Categoria[]>([]);
  loading = signal(false);
  errorMensaje = signal<string | null>(null);
  aEliminar = signal<{ tipo: Tab; id: string; nombre: string } | null>(null);

  busqueda = signal('');
  autoresFiltrados = computed(() => this.filtrarPorNombre(this.autores()));
  editorialesFiltradas = computed(() => this.filtrarPorNombre(this.editoriales()));
  categoriasFiltradas = computed(() => this.filtrarPorNombre(this.categorias()));

  private filtrarPorNombre<T extends { nombre: string }>(items: T[]): T[] {
    const termino = normalizar(this.busqueda());
    if (!termino) return items;
    return items.filter((item) => normalizar(item.nombre).includes(termino));
  }

  autorForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    nacionalidad: [''],
    biografia: [''],
  });

  editorialForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    pais: [''],
    sitioWeb: [''],
  });

  categoriaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    descripcion: [''],
  });

  columnasAutores: DataTableColumn<Autor>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'nacionalidad', label: 'Nacionalidad' },
  ];

  columnasEditoriales: DataTableColumn<Editorial>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'pais', label: 'País' },
  ];

  columnasCategorias: DataTableColumn<Categoria>[] = [
    { key: 'nombre', label: 'Nombre' },
    { key: 'descripcion', label: 'Descripción' },
  ];

  constructor() {
    this.cargarTodo();
  }

  cambiarTab(tab: Tab): void {
    this.tab.set(tab);
    this.busqueda.set('');
  }

  onSearch(valor: string): void {
    this.busqueda.set(valor);
  }

  abrirCrear(): void {
    this.errorMensaje.set(null);
    this.mostrarForm.set(true);
  }

  cerrarForm(): void {
    this.mostrarForm.set(false);
  }

  private cargarTodo(): void {
    this.loading.set(true);
    this.catalogoService.listarAutores().subscribe((data) => this.autores.set(data));
    this.catalogoService.listarEditoriales().subscribe((data) => this.editoriales.set(data));
    this.catalogoService.listarCategorias().subscribe({
      next: (data) => {
        this.categorias.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  agregarAutor(): void {
    if (this.autorForm.invalid) return;
    const valores = this.autorForm.getRawValue();
    this.catalogoService
      .crearAutor({
        nombre: valores.nombre,
        nacionalidad: valores.nacionalidad || undefined,
        biografia: valores.biografia || undefined,
      })
      .subscribe({
        next: (autor) => {
          this.autores.update((actuales) => [...actuales, autor]);
          this.autorForm.reset({ nombre: '', nacionalidad: '', biografia: '' });
          this.mostrarForm.set(false);
        },
        error: () => this.errorMensaje.set('No se pudo crear el autor.'),
      });
  }

  agregarEditorial(): void {
    if (this.editorialForm.invalid) return;
    const valores = this.editorialForm.getRawValue();
    this.catalogoService
      .crearEditorial({
        nombre: valores.nombre,
        pais: valores.pais || undefined,
        sitioWeb: valores.sitioWeb || undefined,
      })
      .subscribe({
        next: (editorial) => {
          this.editoriales.update((actuales) => [...actuales, editorial]);
          this.editorialForm.reset({ nombre: '', pais: '', sitioWeb: '' });
          this.mostrarForm.set(false);
        },
        error: () => this.errorMensaje.set('No se pudo crear la editorial.'),
      });
  }

  agregarCategoria(): void {
    if (this.categoriaForm.invalid) return;
    const valores = this.categoriaForm.getRawValue();
    this.catalogoService
      .crearCategoria({
        nombre: valores.nombre,
        descripcion: valores.descripcion || undefined,
      })
      .subscribe({
        next: (categoria) => {
          this.categorias.update((actuales) => [...actuales, categoria]);
          this.categoriaForm.reset({ nombre: '', descripcion: '' });
          this.mostrarForm.set(false);
        },
        error: () => this.errorMensaje.set('No se pudo crear la categoría.'),
      });
  }

  pedirEliminar(tipo: Tab, item: { id: string; nombre: string }): void {
    this.aEliminar.set({ tipo, id: item.id, nombre: item.nombre });
  }

  confirmarEliminar(): void {
    const objetivo = this.aEliminar();
    if (!objetivo) return;

    const eliminar$ =
      objetivo.tipo === 'autores'
        ? this.catalogoService.eliminarAutor(objetivo.id)
        : objetivo.tipo === 'editoriales'
          ? this.catalogoService.eliminarEditorial(objetivo.id)
          : this.catalogoService.eliminarCategoria(objetivo.id);

    eliminar$.subscribe(() => {
      if (objetivo.tipo === 'autores') {
        this.autores.update((actuales) => actuales.filter((a) => a.id !== objetivo.id));
      } else if (objetivo.tipo === 'editoriales') {
        this.editoriales.update((actuales) => actuales.filter((e) => e.id !== objetivo.id));
      } else {
        this.categorias.update((actuales) => actuales.filter((c) => c.id !== objetivo.id));
      }
      this.aEliminar.set(null);
    });
  }

  cancelarEliminar(): void {
    this.aEliminar.set(null);
  }
}
