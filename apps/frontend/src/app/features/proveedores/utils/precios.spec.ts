import { describe, expect, it } from 'vitest';
import { HistorialPrecio } from '../models/historial-precio.model';
import { resumirPorLibro, ultimoPorProveedor } from './precios';

const fila = (p: Partial<HistorialPrecio>): HistorialPrecio => ({
  pedidoId: 'p',
  fecha: '2026-01-01',
  estado: 'recibido',
  proveedorId: 'a',
  proveedor: 'A',
  libroId: 'l1',
  titulo: 'Libro',
  precioCosto: 100,
  cantidad: 1,
  ...p,
});

describe('precios de proveedores', () => {
  it('resume por libro: el primero es el último precio', () => {
    const r = resumirPorLibro([
      fila({ precioCosto: 120 }),
      fila({ precioCosto: 90 }),
      fila({ precioCosto: 100 }),
      fila({ libroId: 'l2', titulo: 'Abc', precioCosto: 50 }),
    ]);
    expect(r.map((x) => x.titulo)).toEqual(['Abc', 'Libro']);
    expect(r[1]).toMatchObject({ ultimo: 120, minimo: 90, maximo: 120, compras: 3 });
  });

  it('compara proveedores con su precio más reciente, de menor a mayor', () => {
    const r = ultimoPorProveedor([
      fila({ proveedorId: 'a', proveedor: 'A', precioCosto: 130 }),
      fila({ proveedorId: 'b', proveedor: 'B', precioCosto: 110 }),
      fila({ proveedorId: 'a', proveedor: 'A', precioCosto: 80 }),
    ]);
    expect(r.map((x) => [x.proveedor, x.precioCosto])).toEqual([
      ['B', 110],
      ['A', 130],
    ]);
  });
});
