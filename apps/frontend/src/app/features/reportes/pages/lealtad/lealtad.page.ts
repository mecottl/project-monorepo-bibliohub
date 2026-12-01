import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { exportarExcel } from '@shared/utils/excel/excel-export';
import { imprimirReporte, seccion } from '@shared/utils/reporte-pdf';
import { ReportesTabsComponent } from '../../components/reportes-tabs/reportes-tabs.component';
import { ReportesService } from '@domain/reportes/reportes.service';
import { ClienteActivo } from '@domain/reportes/reporte.model';

@Component({
  selector: 'app-lealtad',
  imports: [DataTableComponent, PageHeaderComponent, ReportesTabsComponent],
  template: `
    <section class="lea">
      <app-page-header titulo="Reportes" />
      <app-reportes-tabs />

      <div class="lea__encabezado">
        <h2 class="font-display">Diez clientes con más puntos</h2>
        <div class="lea__descargas">
          <button type="button" class="btn-outline" (click)="pdf()">Descargar PDF</button>
          <button type="button" class="btn-outline" (click)="excel()">Descargar Excel</button>
        </div>
      </div>

      @if (aviso()) {
        <p class="lea__aviso" role="alert">{{ aviso() }}</p>
      }

      <app-data-table
        [columns]="columnas"
        [data]="clientes()"
        [loading]="cargando()"
        trackByKey="id"
      />
    </section>
  `,
  styles: `
    .lea {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .lea__encabezado {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .lea__descargas {
      display: flex;
      gap: 8px;
    }
    .lea__descargas .btn-outline {
      width: auto;
    }
    .lea__aviso {
      margin: 0;
      color: var(--color-error, #b3261e);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LealtadPage {
  private readonly reportes = inject(ReportesService);

  clientes = signal<ClienteActivo[]>([]);
  cargando = signal(true);
  aviso = signal('');

  readonly columnas: DataTableColumn<ClienteActivo>[] = [
    { key: 'nombre', label: 'Cliente', formatter: (v, f) => (v as string | null) || f.telefono },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'compras', label: 'Compras', align: 'right' },
    { key: 'puntos', label: 'Puntos', align: 'right' },
    {
      key: 'ultimaCompra',
      label: 'Última compra',
      formatter: (v) => (v ? new Date(v as string).toLocaleDateString('es-MX') : '—'),
    },
  ];

  constructor() {
    this.reportes.clientesActivos().subscribe({
      next: (d) => {
        this.clientes.set(d);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  excel(): void {
    exportarExcel('clientes-mas-activos', this.columnas, this.clientes());
  }

  pdf(): void {
    const ok = imprimirReporte({
      titulo: 'Programa de lealtad: clientes más activos',
      subtitulo: 'Diez clientes con mayor saldo de puntos',
      secciones: [seccion('Clientes', this.columnas, this.clientes())],
    });
    this.aviso.set(
      ok ? '' : 'El navegador bloqueó la ventana del PDF; permite las ventanas emergentes.',
    );
  }
}
