import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { StatCardComponent } from '@shared/ui/stat-card/stat-card.component';
import { descargarPlantilla, leerFilasExcel } from '@shared/utils/excel/excel-import';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { FilaImportacion, ReporteImportacion } from '@domain/catalogo/catalogo.model';

const MAX_FILAS = 500;
const MAX_BYTES = 2 * 1024 * 1024;
const ENCABEZADOS = [
  'ISBN',
  'Título',
  'Autor',
  'Editorial',
  'Categoría',
  'Precio',
  'Costo',
  'Stock',
];

const TEXTO_ESTADO: Record<FilaImportacion['estado'], string> = {
  valida: 'Lista',
  error: 'Con errores',
  duplicada: 'Duplicada',
};

@Component({
  selector: 'app-importar-libros',
  imports: [RouterLink, PageHeaderComponent, StatCardComponent],
  templateUrl: './importar-libros.page.html',
  styleUrl: './importar-libros.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportarLibrosPage {
  private readonly catalogo = inject(CatalogoService);
  readonly textoEstado = TEXTO_ESTADO;

  archivoNombre = signal<string | null>(null);
  filasCrudas = signal<Record<string, unknown>[]>([]);
  filas = signal<FilaImportacion[]>([]);
  filtro = signal<'todas' | 'problemas'>('todas');
  validando = signal(false);
  importando = signal(false);
  error = signal<string | null>(null);
  reporte = signal<ReporteImportacion | null>(null);

  listas = computed(() => this.filas().filter((f) => f.estado === 'valida').length);
  conErrores = computed(() => this.filas().filter((f) => f.estado === 'error').length);
  duplicadas = computed(() => this.filas().filter((f) => f.estado === 'duplicada').length);
  visibles = computed(() =>
    this.filtro() === 'problemas'
      ? this.filas().filter((f) => f.estado !== 'valida')
      : this.filas(),
  );

  descargarPlantilla(): void {
    descargarPlantilla('plantilla-libros', ENCABEZADOS, [
      '9786073168518',
      'Cien años de soledad',
      'Gabriel García Márquez',
      'Planeta',
      'Narrativa',
      349,
      210,
      10,
    ]);
  }

  async alElegirArchivo(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    this.reiniciar();

    if (!/\.(csv|xlsx|xls)$/i.test(archivo.name)) {
      this.error.set('El archivo debe ser CSV o Excel (.csv, .xlsx, .xls).');
      entrada.value = '';
      return;
    }
    if (archivo.size > MAX_BYTES) {
      this.error.set('El archivo no debe superar 2 MB.');
      entrada.value = '';
      return;
    }

    try {
      const filas = await leerFilasExcel(archivo);
      if (!filas.length) {
        this.error.set('El archivo no tiene filas de datos.');
        return;
      }
      if (filas.length > MAX_FILAS) {
        this.error.set(
          `El archivo tiene ${filas.length} filas; el máximo por importación es ${MAX_FILAS}.`,
        );
        return;
      }
      this.archivoNombre.set(archivo.name);
      this.filasCrudas.set(filas);
      this.validar(filas);
    } catch {
      this.error.set('No se pudo leer el archivo. Revisa que sea un CSV o Excel válido.');
    }
  }

  private validar(filas: Record<string, unknown>[]): void {
    this.validando.set(true);
    this.catalogo.validarImportacion(filas).subscribe({
      next: (resultado) => {
        this.filas.set(resultado);
        this.validando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.validando.set(false);
        this.error.set(this.mensaje(err, 'No se pudo validar el archivo.'));
      },
    });
  }

  importar(): void {
    if (!this.listas() || this.importando()) return;
    this.importando.set(true);
    this.error.set(null);
    this.catalogo.importarLibros(this.filasCrudas()).subscribe({
      next: (reporte) => {
        this.reporte.set(reporte);
        this.filas.set(reporte.filas);
        this.filasCrudas.set([]);
        this.importando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.importando.set(false);
        this.error.set(this.mensaje(err, 'No se pudo importar. No se guardó ningún libro.'));
      },
    });
  }

  nuevaImportacion(): void {
    this.reiniciar();
    this.archivoNombre.set(null);
  }

  private reiniciar(): void {
    this.error.set(null);
    this.filas.set([]);
    this.filasCrudas.set([]);
    this.reporte.set(null);
    this.filtro.set('todas');
  }

  private mensaje(err: HttpErrorResponse, porDefecto: string): string {
    const m = err.error?.message;
    if (Array.isArray(m)) return m[0] ?? porDefecto;
    return typeof m === 'string' ? m : porDefecto;
  }
}
