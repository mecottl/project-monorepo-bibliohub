import { BadRequestException } from '@nestjs/common';
import { calcularDevolucion, EntradaCalculo, reembolsoUnitario } from './calcular-devolucion';

const base = (extra: Partial<EntradaCalculo> = {}): EntradaCalculo => ({
  lineas: [
    { libroId: 'a', cantidad: 3, devuelta: 0, precioUnitario: 100 },
    { libroId: 'b', cantidad: 1, devuelta: 0, precioUnitario: 50 },
  ],
  items: [{ libroId: 'a', cantidad: 2 }],
  subtotal: 350,
  descuentoPuntos: 0,
  yaReembolsado: 0,
  puntosGanados: 35,
  puntosYaRevertidos: 0,
  saldoCliente: 100,
  ...extra,
});

describe('calcularDevolucion', () => {
  it('reembolsa precio × cantidad y revierte los puntos proporcionales', () => {
    const r = calcularDevolucion(base());
    expect(r.monto).toBe(200);
    expect(r.lineas).toEqual([{ libroId: 'a', cantidad: 2, monto: 200 }]);
    expect(r.puntos).toBe(20); // 35 puntos × 200 / 350
  });

  it('con descuento por puntos reembolsa solo lo que se pagó', () => {
    // subtotal 350, descuento 35 → se pagó el 90 %
    const r = calcularDevolucion(base({ descuentoPuntos: 35, puntosGanados: 31 }));
    expect(r.monto).toBe(180);
    expect(reembolsoUnitario(100, 350, 35)).toBe(90);
  });

  it('no permite devolver más de lo comprado ni lo ya devuelto', () => {
    const e = base({ items: [{ libroId: 'a', cantidad: 4 }] });
    expect(() => calcularDevolucion(e)).toThrow(BadRequestException);
    const previa = base({
      lineas: [{ libroId: 'a', cantidad: 3, devuelta: 3, precioUnitario: 100 }],
    });
    expect(() => calcularDevolucion(previa)).toThrow(/ya se devolvió por completo/);
  });

  it('rechaza libros ajenos a la compra, repetidos y cantidades inválidas', () => {
    expect(() => calcularDevolucion(base({ items: [{ libroId: 'z', cantidad: 1 }] }))).toThrow(
      /no forma parte/,
    );
    expect(() =>
      calcularDevolucion(
        base({
          items: [
            { libroId: 'a', cantidad: 1 },
            { libroId: 'a', cantidad: 1 },
          ],
        }),
      ),
    ).toThrow(/más de una vez/);
    expect(() => calcularDevolucion(base({ items: [{ libroId: 'a', cantidad: 0 }] }))).toThrow(
      BadRequestException,
    );
    expect(() => calcularDevolucion(base({ items: [] }))).toThrow(/al menos un libro/);
  });

  it('la suma de devoluciones nunca excede lo pagado (centavos de redondeo)', () => {
    // 3 unidades a $33.33 con 10 % de descuento: pagado = 89.99
    const lineas = [{ libroId: 'a', cantidad: 3, devuelta: 2, precioUnitario: 33.33 }];
    const e = base({
      lineas,
      items: [{ libroId: 'a', cantidad: 1 }],
      subtotal: 99.99,
      descuentoPuntos: 10,
      yaReembolsado: 59.99,
      puntosGanados: 9,
    });
    const r = calcularDevolucion(e);
    expect(r.monto).toBe(30);
    expect(59.99 + r.monto).toBeCloseTo(89.99, 2);
  });

  it('los puntos revertidos no pasan de los que faltan ni del saldo del cliente', () => {
    expect(calcularDevolucion(base({ saldoCliente: 5 })).puntos).toBe(5);
    expect(calcularDevolucion(base({ puntosYaRevertidos: 30 })).puntos).toBe(5);
    expect(calcularDevolucion(base({ saldoCliente: null })).puntos).toBe(0);
  });
});
