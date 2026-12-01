import { BadRequestException } from '@nestjs/common';

// Cálculo puro de una devolución parcial (sin base de datos): qué se puede devolver, cuánto se
// reembolsa y cuántos puntos se revierten.
//
// Reglas:
// - Solo se devuelve lo comprado y aún no devuelto, por libro.
// - El reembolso es proporcional a lo que se pagó realmente: precio × (1 − descuento por puntos / subtotal).
//   El envío y los puntos canjeados como descuento no se reembolsan en devoluciones parciales.
// - Nunca se reembolsa más de lo pagado por la mercancía (subtotal − descuento) entre todas las devoluciones.
// - Se revierten los puntos ganados en la misma proporción, sin pasar de los que quedan por revertir ni del
//   saldo actual del cliente (el saldo no puede quedar negativo).

export interface LineaCompra {
  libroId: string;
  cantidad: number;
  devuelta: number;
  precioUnitario: number;
}

export interface EntradaCalculo {
  lineas: LineaCompra[];
  items: { libroId: string; cantidad: number }[];
  subtotal: number;
  descuentoPuntos: number;
  yaReembolsado: number;
  puntosGanados: number;
  puntosYaRevertidos: number;
  /** Saldo actual del cliente; null si la compra no tiene cliente. */
  saldoCliente: number | null;
}

export interface ResultadoCalculo {
  lineas: { libroId: string; cantidad: number; monto: number }[];
  monto: number;
  puntos: number;
}

export const redondear = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/** Proporción de lo pagado sobre el subtotal (1 si no hubo descuento por puntos). */
export function factorPagado(subtotal: number, descuentoPuntos: number): number {
  return subtotal > 0 ? Math.max(subtotal - descuentoPuntos, 0) / subtotal : 1;
}

export function reembolsoUnitario(
  precio: number,
  subtotal: number,
  descuentoPuntos: number,
): number {
  return redondear(precio * factorPagado(subtotal, descuentoPuntos));
}

export function calcularDevolucion(e: EntradaCalculo): ResultadoCalculo {
  if (!e.items.length) throw new BadRequestException('Elige al menos un libro para devolver.');

  const factor = factorPagado(e.subtotal, e.descuentoPuntos);
  const pagadoMercancia = redondear(Math.max(e.subtotal - e.descuentoPuntos, 0));
  const lineas: ResultadoCalculo['lineas'] = [];
  const vistos = new Set<string>();

  for (const item of e.items) {
    if (vistos.has(item.libroId)) {
      throw new BadRequestException('Un libro aparece más de una vez en la devolución.');
    }
    vistos.add(item.libroId);
    if (!Number.isInteger(item.cantidad) || item.cantidad < 1) {
      throw new BadRequestException('La cantidad a devolver debe ser un entero positivo.');
    }
    const linea = e.lineas.find((l) => l.libroId === item.libroId);
    if (!linea) throw new BadRequestException('Uno de los libros no forma parte de esta compra.');
    const disponible = linea.cantidad - linea.devuelta;
    if (item.cantidad > disponible) {
      throw new BadRequestException(
        disponible > 0
          ? `Solo quedan ${disponible} unidades por devolver de uno de los libros.`
          : 'Uno de los libros ya se devolvió por completo.',
      );
    }
    lineas.push({
      libroId: item.libroId,
      cantidad: item.cantidad,
      monto: redondear(item.cantidad * linea.precioUnitario * factor),
    });
  }

  const restante = redondear(pagadoMercancia - e.yaReembolsado);
  let monto = redondear(lineas.reduce((s, l) => s + l.monto, 0));
  if (monto > restante) {
    // Diferencia de centavos por redondeo: la última devolución nunca excede lo pagado.
    const exceso = redondear(monto - restante);
    lineas[lineas.length - 1].monto = Math.max(
      redondear(lineas[lineas.length - 1].monto - exceso),
      0,
    );
    monto = Math.max(restante, 0);
  }
  if (monto <= 0) {
    throw new BadRequestException('No hay nada que reembolsar por esos libros.');
  }

  let puntos = 0;
  if (e.saldoCliente !== null && e.puntosGanados > 0 && pagadoMercancia > 0) {
    const proporcional = Math.round((e.puntosGanados * monto) / pagadoMercancia);
    puntos = Math.min(proporcional, e.puntosGanados - e.puntosYaRevertidos, e.saldoCliente);
    puntos = Math.max(puntos, 0);
  }

  return { lineas, monto, puntos };
}
