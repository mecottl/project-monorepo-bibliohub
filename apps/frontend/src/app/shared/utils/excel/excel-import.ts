import * as XLSX from 'xlsx';

/** Lee la primera hoja de un CSV o Excel como filas con los encabezados como claves. */
export async function leerFilasExcel(archivo: File): Promise<Record<string, unknown>[]> {
  const esCsv = /\.csv$/i.test(archivo.name) || archivo.type === 'text/csv';
  // CSV como texto para conservar los acentos UTF-8; Excel como binario.
  const libro = esCsv
    ? XLSX.read(await archivo.text(), { type: 'string' })
    : XLSX.read(await archivo.arrayBuffer(), { type: 'array' });
  const hoja = libro.Sheets[libro.SheetNames[0]];
  if (!hoja) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja, { defval: '', raw: true });
}

/** Descarga un .xlsx con los encabezados y una fila de ejemplo. */
export function descargarPlantilla(
  nombreArchivo: string,
  encabezados: string[],
  ejemplo: (string | number)[],
): void {
  const hoja = XLSX.utils.aoa_to_sheet([encabezados, ejemplo]);
  hoja['!cols'] = encabezados.map((e) => ({ wch: Math.max(e.length + 2, 14) }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Libros');
  XLSX.writeFile(libro, nombreArchivo.endsWith('.xlsx') ? nombreArchivo : `${nombreArchivo}.xlsx`);
}
