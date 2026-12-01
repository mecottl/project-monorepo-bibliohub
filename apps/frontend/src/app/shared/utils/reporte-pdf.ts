import { DataTableColumn } from '@shared/ui/data-table/data-table.model';

// Reporte imprimible: se abre en una pestaña nueva y se lanza la impresión; "Guardar como PDF"
// en el diálogo genera el archivo (mismo enfoque que el comprobante y las etiquetas).

export interface SeccionReporte {
  titulo: string;
  columnas: DataTableColumn<never>[];
  filas: object[];
}

export interface DatosReporte {
  titulo: string;
  /** Rango, filtros u otra aclaración bajo el título. */
  subtitulo?: string;
  /** Cifras destacadas (etiqueta, valor). */
  resumen?: [string, string][];
  secciones: SeccionReporte[];
}

const escapar = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function seccion<T extends object>(
  titulo: string,
  columnas: DataTableColumn<T>[],
  filas: T[],
): SeccionReporte {
  return { titulo, columnas: columnas as unknown as DataTableColumn<never>[], filas };
}

export function htmlReporte(datos: DatosReporte, emitido = new Date()): string {
  const resumen = (datos.resumen ?? [])
    .map(([l, v]) => `<div class="r"><span>${escapar(l)}</span><b>${escapar(v)}</b></div>`)
    .join('');
  const secciones = datos.secciones
    .map((s) => {
      const columnas = s.columnas as unknown as DataTableColumn<Record<string, unknown>>[];
      const cabeza = columnas
        .map((c) => `<th class="${c.align ?? 'left'}">${escapar(c.label)}</th>`)
        .join('');
      const cuerpo = s.filas.length
        ? (s.filas as Record<string, unknown>[])
            .map(
              (f) =>
                `<tr>${columnas
                  .map((c) => {
                    const crudo = f[c.key as string];
                    const v = c.formatter ? c.formatter(crudo, f) : crudo;
                    return `<td class="${c.align ?? 'left'}">${escapar(v)}</td>`;
                  })
                  .join('')}</tr>`,
            )
            .join('')
        : `<tr><td colspan="${columnas.length}" class="vacio">Sin datos en el período</td></tr>`;
      return `<h2>${escapar(s.titulo)}</h2><table><thead><tr>${cabeza}</tr></thead><tbody>${cuerpo}</tbody></table>`;
    })
    .join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapar(datos.titulo)}</title><style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;font-family:Arial,sans-serif;color:#2b2b2b;font-size:10pt}
header{border-bottom:2px solid #8c6440;padding-bottom:6px;margin-bottom:12px}
h1{margin:0;font-size:18pt;color:#6b4f3a}
.sub,.emi{margin:2px 0 0;font-size:9pt;color:#555}
.resumen{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 6px}
.r{border:1px solid #c8a97e;background:#f5f1e8;padding:6px 12px;border-radius:4px;display:flex;flex-direction:column}
.r span{font-size:8pt;color:#555}.r b{font-size:13pt}
h2{font-size:12pt;color:#6b4f3a;margin:16px 0 6px;break-after:avoid}
table{width:100%;border-collapse:collapse}
th{background:#e8dfd1;font-size:9pt}
th,td{border:1px solid #d6cbb9;padding:4px 6px}
tr{break-inside:avoid}
.left{text-align:left}.right{text-align:right}.center{text-align:center}.vacio{text-align:center;color:#777}
</style></head><body><header><h1>BiblioHub · ${escapar(datos.titulo)}</h1>${
    datos.subtitulo ? `<p class="sub">${escapar(datos.subtitulo)}</p>` : ''
  }<p class="emi">Emitido el ${escapar(emitido.toLocaleString('es-MX'))}</p></header>${
    resumen ? `<div class="resumen">${resumen}</div>` : ''
  }${secciones}</body></html>`;
}

/** Devuelve false si el navegador bloqueó la ventana emergente. */
export function imprimirReporte(datos: DatosReporte): boolean {
  const ventana = window.open('', '_blank');
  if (!ventana) return false;
  ventana.document.write(htmlReporte(datos));
  ventana.document.close();
  ventana.focus();
  ventana.print();
  return true;
}
