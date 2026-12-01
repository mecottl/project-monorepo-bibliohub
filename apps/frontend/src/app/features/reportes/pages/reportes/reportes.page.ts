import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataTableColumn } from '@shared/ui/data-table/data-table.model';
import { DataTableComponent } from '@shared/ui/data-table/data-table.component';
import { StatCardComponent } from '@shared/ui/stat-card/stat-card.component';
import { PageHeaderComponent } from '@shared/ui/page-header/page-header.component';
import { exportarExcel } from '@shared/utils/excel/excel-export';
import { imprimirReporte, seccion } from '@shared/utils/reporte-pdf';
import { ReportesTabsComponent } from '../../components/reportes-tabs/reportes-tabs.component';
import { ReportesService } from '@domain/reportes/reportes.service';
import {
  LibroMasVendido,
  RendimientoEmpleado,
  ResumenVentasPeriodo,
  VentasPorDia,
} from '@domain/reportes/reporte.model';

function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function haceDiasISO(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - dias);
  return fecha.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-reportes',
  imports: [
    FormsModule,
    DataTableComponent,
    StatCardComponent,
    PageHeaderComponent,
    ReportesTabsComponent,
  ],
  templateUrl: './reportes.page.html',
  styleUrl: './reportes.page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportesPage {
  private readonly reportesService = inject(ReportesService);

  rendimiento = signal<RendimientoEmpleado[]>([]);
  masVendidos = signal<LibroMasVendido[]>([]);
  ventasPorDia = signal<VentasPorDia[]>([]);
  resumen = signal<ResumenVentasPeriodo | null>(null);
  loading = signal(true);
  avisoPdf = signal('');

  fechaDesde = signal(haceDiasISO(30));
  fechaHasta = signal(hoyISO());

  totalVentasPeriodo = computed(() =>
    this.ventasPorDia().reduce((acc, v) => acc + v.totalVentas, 0),
  );
  montoTotalPeriodo = computed(() =>
    this.ventasPorDia().reduce((acc, v) => acc + Number(v.montoTotal), 0),
  );

  columnasRendimiento: DataTableColumn<RendimientoEmpleado>[] = [
    { key: 'nombre', label: 'Empleado' },
    { key: 'rol', label: 'Rol' },
    { key: 'totalVentas', label: 'Ventas', align: 'right' },
    {
      key: 'montoTotal',
      label: 'Monto total',
      align: 'right',
      formatter: (value) => (value ? `$${Number(value).toFixed(2)}` : '—'),
    },
  ];

  columnasMasVendidos: DataTableColumn<LibroMasVendido>[] = [
    { key: 'titulo', label: 'Libro' },
    { key: 'unidadesVendidas', label: 'Unidades', align: 'right' },
    {
      key: 'ingresosGenerados',
      label: 'Ingresos',
      align: 'right',
      formatter: (value) => `$${Number(value).toFixed(2)}`,
    },
  ];

  columnasVentasPorDia: DataTableColumn<VentasPorDia>[] = [
    { key: 'fecha', label: 'Fecha' },
    { key: 'totalVentas', label: 'Ventas', align: 'right' },
    {
      key: 'montoTotal',
      label: 'Monto',
      align: 'right',
      formatter: (value) => `$${Number(value).toFixed(2)}`,
    },
  ];

  columnasTopPeriodo: DataTableColumn<ResumenVentasPeriodo['masVendidos'][number]>[] = [
    { key: 'titulo', label: 'Libro' },
    { key: 'unidades', label: 'Unidades', align: 'right' },
    {
      key: 'ingresos',
      label: 'Ingresos',
      align: 'right',
      formatter: (value) => `$${Number(value).toFixed(2)}`,
    },
  ];

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.loading.set(true);
    this.reportesService.rendimientoEmpleados().subscribe((data) => this.rendimiento.set(data));
    this.reportesService.librosMasVendidos().subscribe((data) => this.masVendidos.set(data));
    this.cargarVentasPorPeriodo();
  }

  cargarVentasPorPeriodo(): void {
    this.reportesService
      .resumenVentas(this.fechaDesde(), this.fechaHasta())
      .subscribe((data) => this.resumen.set(data));
    this.reportesService.ventasPorPeriodo(this.fechaDesde(), this.fechaHasta()).subscribe({
      next: (data) => {
        this.ventasPorDia.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onFechaDesdeChange(valor: string): void {
    this.fechaDesde.set(valor);
    this.cargarVentasPorPeriodo();
  }

  onFechaHastaChange(valor: string): void {
    this.fechaHasta.set(valor);
    this.cargarVentasPorPeriodo();
  }

  exportarVentasPorDia(): void {
    exportarExcel(
      `ventas-por-dia_${this.fechaDesde()}_${this.fechaHasta()}`,
      this.columnasVentasPorDia,
      this.ventasPorDia(),
    );
  }

  exportarRendimiento(): void {
    exportarExcel('rendimiento-empleados', this.columnasRendimiento, this.rendimiento());
  }

  exportarMasVendidos(): void {
    exportarExcel('libros-mas-vendidos', this.columnasMasVendidos, this.masVendidos());
  }

  private abrirPdf(ok: boolean): void {
    this.avisoPdf.set(
      ok ? '' : 'El navegador bloqueó la ventana del PDF; permite las ventanas emergentes.',
    );
  }

  pdfVentasPeriodo(): void {
    const r = this.resumen();
    this.abrirPdf(
      imprimirReporte({
        titulo: 'Reporte de ventas por período',
        subtitulo: `Del ${this.fechaDesde()} al ${this.fechaHasta()} · ventas en tienda completadas`,
        resumen: [
          ['Ventas', String(r?.ventas ?? 0)],
          ['Monto total', `$${(r?.monto ?? 0).toFixed(2)}`],
          ['Promedio por venta', `$${(r?.promedio ?? 0).toFixed(2)}`],
        ],
        secciones: [
          seccion('Ventas por día', this.columnasVentasPorDia, this.ventasPorDia()),
          seccion('Cinco libros más vendidos', this.columnasTopPeriodo, r?.masVendidos ?? []),
        ],
      }),
    );
  }

  pdfRendimiento(): void {
    this.abrirPdf(
      imprimirReporte({
        titulo: 'Rendimiento por empleado',
        secciones: [seccion('Empleados', this.columnasRendimiento, this.rendimiento())],
      }),
    );
  }

  pdfMasVendidos(): void {
    this.abrirPdf(
      imprimirReporte({
        titulo: 'Libros más vendidos',
        secciones: [seccion('Libros', this.columnasMasVendidos, this.masVendidos())],
      }),
    );
  }
}
