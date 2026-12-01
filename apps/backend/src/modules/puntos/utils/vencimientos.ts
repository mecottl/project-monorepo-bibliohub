// Caducidad de puntos (#57), sin base de datos.
//
// Los puntos ganados se consideran "lotes" con la fecha en que se ganaron. Lo que el cliente ya gastó o
// perdió (canjes, devoluciones y vencimientos previos, todos movimientos `canjeado`) consume primero
// los lotes más antiguos (FIFO). Lo que queda de cada lote vence `diasExpiracion` días después de
// ganarse.

export interface LoteGanado {
  fecha: Date;
  puntos: number;
}

export interface ResultadoVencimientos {
  /** Puntos que ya deberían haber vencido (los que se descuentan al correr el proceso). */
  vencidos: number;
  /** Puntos que vencen dentro de los próximos `diasAviso` días. */
  porVencer: number;
  /** Fecha del próximo vencimiento (el primer lote con puntos que aún no vence), o null. */
  proximoVencimiento: Date | null;
}

const DIA_MS = 86_400_000;

export function calcularVencimientos(entrada: {
  ganados: LoteGanado[];
  /** Total de movimientos `canjeado` del cliente (canjes + devoluciones + vencimientos anteriores). */
  consumido: number;
  hoy: Date;
  diasExpiracion: number;
  diasAviso: number;
}): ResultadoVencimientos {
  const { ganados, hoy, diasExpiracion, diasAviso } = entrada;
  if (diasExpiracion <= 0) return { vencidos: 0, porVencer: 0, proximoVencimiento: null };

  let porConsumir = Math.max(entrada.consumido, 0);
  let vencidos = 0;
  let porVencer = 0;
  let proximo: Date | null = null;
  const limiteAviso = hoy.getTime() + diasAviso * DIA_MS;

  const lotes = [...ganados].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  for (const lote of lotes) {
    const gastado = Math.min(porConsumir, lote.puntos);
    porConsumir -= gastado;
    const restante = lote.puntos - gastado;
    if (restante <= 0) continue;

    const vence = lote.fecha.getTime() + diasExpiracion * DIA_MS;
    if (vence <= hoy.getTime()) {
      vencidos += restante;
    } else {
      if (vence <= limiteAviso) porVencer += restante;
      if (proximo === null) proximo = new Date(vence);
    }
  }
  return { vencidos, porVencer, proximoVencimiento: proximo };
}

export interface NivelInfo {
  nivel: 'Bronce' | 'Plata' | 'Oro';
  multiplicador: number;
  comprasAnio: number;
}

export interface UmbralesNivel {
  plataDesde: number;
  oroDesde: number;
  multiplicadorPlata: number;
  multiplicadorOro: number;
}

/** Siguiente nivel y cuánto falta de compras para alcanzarlo (null si ya es Oro). */
export function siguienteNivel(
  actual: NivelInfo,
  u: UmbralesNivel,
): { nombre: 'Plata' | 'Oro'; desde: number; faltan: number; multiplicador: number } | null {
  if (actual.nivel === 'Oro') return null;
  const esBronce = actual.nivel === 'Bronce';
  const desde = esBronce ? u.plataDesde : u.oroDesde;
  return {
    nombre: esBronce ? 'Plata' : 'Oro',
    desde,
    faltan: Math.max(Math.round((desde - actual.comprasAnio) * 100) / 100, 0),
    multiplicador: esBronce ? u.multiplicadorPlata : u.multiplicadorOro,
  };
}
