import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { StatCardComponent } from '@shared/ui/stat-card/stat-card.component';
import { exportarExcel } from '@shared/utils/excel/excel-export';
import { imprimirReporte, seccion } from '@shared/utils/reporte-pdf';
import { ReportesTabsComponent } from '../../components/reportes-tabs/reportes-tabs.component';
import { ReportesService } from '@domain/reportes/reportes.service';
import { CatalogoService } from '@domain/catalogo/catalogo.service';
import { Categoria } from '@domain/catalogo/catalogo.model';
import { LibroRotacion } from '@domain/reportes/reporte.model';

const iso = (f: Date) => f.toISOString().slice(0, 10);

@Component({
  selector: 'app-rotacion',
  imports: [
    FormsModule,
    DataTableComponent,
    PageHeaderComponent,
    StatCardComponent,
    ReportesTabsComponent,
  ],
  template: `
    <section class="rot">
      <app-page-header titulo="Reportes" />
      <app-reportes-tabs />

      <div class="filtros-bar">
        <label>
          Desde
          <input type="date" [ngModel]="desde()" (ngModelChange)="cambiar(desde, $event)" />
        </label>
        <label>
          Hasta
          <input type="date" [ngModel]="hasta()" (ngModelChange)="cambiar(hasta, $event)" />
        </label>
        <label>
          Género
          <select [ngModel]="categoriaId()" (ngModelChange)="cambiar(categoriaId, $event)">
            <option value="">Todos</option>
            @for (c of categorias(); track c.id) {
              <option [value]="c.id">{{ c.nombre }}</option>
            }
          </select>
        </label>
        <div class="filtros-bar__acciones">
          <button type="button" class="btn-outline" (click)="pdf()">Descargar PDF</button>
          <button type="button" class="btn-outline" (click)="excel()">Descargar Excel</button>
        </div>
      </div>

      <div class="rot__stats">
        <app-stat-card label="Libros" [value]="libros().length" />
        <app-stat-card label="Con existencia baja" [value]="bajos()" />
        <app-stat-card label="Valor del inventario" [value]="'$' + valorTotal().toFixed(2)" />
      </div>

      @if (aviso()) {
        <p class="rot__aviso" role="alert">{{ aviso() }}</p>
      }

      <app-data-table
        [columns]="columnas"
        [data]="libros()"
        [loading]="cargando()"
        trackByKey="id"
      />
    </section>
  `,
  styles: `
    .rot {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .rot__stats {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .rot__aviso {
      margin: 0;
      color: var(--color-error, #b3261e);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RotacionPage {
  private readonly reportes = inject(ReportesService);
  private readonly catalogo = inject(CatalogoService);

  desde = signal(iso(new Date(Date.now() - 90 * 86_400_000)));
  hasta = signal(iso(new Date()));
  categoriaId = signal('');
  categorias = signal<Categoria[]>([]);
  libros = signal<LibroRotacion[]>([]);
  cargando = signal(true);
  aviso = signal('');

  bajos = computed(() => this.libros().filter((l) => l.existenciaBaja).length);
  valorTotal = computed(() => this.libros().reduce((s, l) => s + l.valorInventario, 0));

  readonly columnas: DataTableColumn<LibroRotacion>[] = [
    { key: 'titulo', label: 'Libro' },
    { key: 'categoria', label: 'Género', formatter: (v) => (v as string | null) ?? '—' },
    { key: 'unidadesVendidas', label: 'Vendidas', align: 'right' },
    { key: 'existencia', label: 'Existencia', align: 'right' },
    {
      key: 'existenciaBaja',
      label: 'Estado',
      formatter: (v) => (v ? 'Existencia baja' : 'Normal'),
    },
    {
      key: 'valorInventario',
      label: 'Valor del inventario',
      align: 'right',
      formatter: (v) => `$${Number(v).toFixed(2)}`,
    },
  ];

  constructor() {
    this.catalogo.listarCategorias().subscribe((c) => this.categorias.set(c));
    this.cargar();
  }

  cambiar(campo: { set(v: string): void }, valor: string): void {
    campo.set(valor);
    this.cargar();
  }

  private cargar(): void {
    this.cargando.set(true);
    this.reportes
      .rotacionInventario(this.desde(), this.hasta(), this.categoriaId() || undefined)
      .subscribe({
        next: (d) => {
          this.libros.set(d);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }

  excel(): void {
    exportarExcel(
      `rotacion-inventario_${this.desde()}_${this.hasta()}`,
      this.columnas,
      this.libros(),
    );
  }

  pdf(): void {
    const genero = this.categorias().find((c) => c.id === this.categoriaId())?.nombre;
    const ok = imprimirReporte({
      titulo: 'Inventario por rotación',
      subtitulo: `Del ${this.desde()} al ${this.hasta()} · ${genero ? `género ${genero}` : 'todos los géneros'} · menor rotación primero`,
      resumen: [
        ['Libros', String(this.libros().length)],
        ['Con existencia baja', String(this.bajos())],
        ['Valor del inventario', `$${this.valorTotal().toFixed(2)}`],
      ],
      secciones: [seccion('Libros', this.columnas, this.libros())],
    });
    this.aviso.set(
      ok ? '' : 'El navegador bloqueó la ventana del PDF; permite las ventanas emergentes.',
    );
  }
}
