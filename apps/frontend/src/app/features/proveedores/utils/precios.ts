import { HistorialPrecio } from '../models/historial-precio.model';

export interface ResumenLibro {
  libroId: string;
  titulo: string;
  ultimo: number;
  minimo: number;
  maximo: number;
  compras: number;
}

/** Un renglón por libro con último, mínimo y máximo precio pagado. Espera filas de la más reciente a la más antigua. */
export function resumirPorLibro(filas: HistorialPrecio[]): ResumenLibro[] {
  const mapa = new Map<string, ResumenLibro>();
  for (const f of filas) {
    const r = mapa.get(f.libroId);
    if (!r) {
      mapa.set(f.libroId, {
        libroId: f.libroId,
        titulo: f.titulo,
        ultimo: f.precioCosto,
        minimo: f.precioCosto,
        maximo: f.precioCosto,
        compras: 1,
      });
    } else {
      r.minimo = Math.min(r.minimo, f.precioCosto);
      r.maximo = Math.max(r.maximo, f.precioCosto);
      r.compras += 1;
    }
  }
  return [...mapa.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
}

/** Precio más reciente por proveedor (para comparar quién cobra menos por un libro), del más barato al más caro. */
export function ultimoPorProveedor(filas: HistorialPrecio[]): HistorialPrecio[] {
  const vistos = new Map<string, HistorialPrecio>();
  for (const f of filas) if (!vistos.has(f.proveedorId)) vistos.set(f.proveedorId, f);
  return [...vistos.values()].sort((a, b) => a.precioCosto - b.precioCosto);
}
