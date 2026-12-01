import { calcularVencimientos, NivelInfo, siguienteNivel } from './vencimientos';

const dia = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000);
const hoy = dia(100);

describe('calcularVencimientos', () => {
  it('sin caducidad configurada (0 días) nada vence', () => {
    const r = calcularVencimientos({
      ganados: [{ fecha: dia(0), puntos: 50 }],
      consumido: 0,
      hoy,
      diasExpiracion: 0,
      diasAviso: 30,
    });
    expect(r).toEqual({ vencidos: 0, porVencer: 0, proximoVencimiento: null });
  });

  it('vence lo ganado hace más de N días que no se ha gastado', () => {
    const r = calcularVencimientos({
      ganados: [
        { fecha: dia(0), puntos: 50 }, // vence el día 90: ya venció
        { fecha: dia(60), puntos: 30 }, // vence el día 150
      ],
      consumido: 0,
      hoy,
      diasExpiracion: 90,
      diasAviso: 30,
    });
    expect(r.vencidos).toBe(50);
    expect(r.porVencer).toBe(0);
    expect(r.proximoVencimiento).toEqual(dia(150));
  });

  it('los canjes consumen primero los puntos más antiguos (FIFO)', () => {
    const r = calcularVencimientos({
      ganados: [
        { fecha: dia(0), puntos: 50 },
        { fecha: dia(60), puntos: 30 },
      ],
      consumido: 40, // se gastaron 40 de los 50 más viejos
      hoy,
      diasExpiracion: 90,
      diasAviso: 30,
    });
    expect(r.vencidos).toBe(10);
  });

  it('avisa de lo que vence dentro de la ventana de aviso', () => {
    const r = calcularVencimientos({
      ganados: [
        { fecha: dia(20), puntos: 20 }, // vence el día 110: dentro de 10 días
        { fecha: dia(60), puntos: 30 }, // vence el día 150: fuera del aviso de 30 días
      ],
      consumido: 0,
      hoy,
      diasExpiracion: 90,
      diasAviso: 30,
    });
    expect(r).toEqual({ vencidos: 0, porVencer: 20, proximoVencimiento: dia(110) });
  });

  it('un vencimiento ya aplicado cuenta como consumido y no se repite', () => {
    const r = calcularVencimientos({
      ganados: [{ fecha: dia(0), puntos: 50 }],
      consumido: 50, // los 50 ya se descontaron como «Puntos vencidos»
      hoy,
      diasExpiracion: 90,
      diasAviso: 30,
    });
    expect(r.vencidos).toBe(0);
  });
});

describe('siguienteNivel', () => {
  const u = { plataDesde: 3000, oroDesde: 8000, multiplicadorPlata: 1.25, multiplicadorOro: 1.5 };
  const nivel = (n: NivelInfo['nivel'], compras: number): NivelInfo => ({
    nivel: n,
    multiplicador: 1,
    comprasAnio: compras,
  });

  it('indica cuánto falta para el siguiente nivel', () => {
    expect(siguienteNivel(nivel('Bronce', 2500), u)).toEqual({
      nombre: 'Plata',
      desde: 3000,
      faltan: 500,
      multiplicador: 1.25,
    });
    expect(siguienteNivel(nivel('Plata', 3000), u)?.faltan).toBe(5000);
  });

  it('en Oro no hay siguiente nivel', () => {
    expect(siguienteNivel(nivel('Oro', 9000), u)).toBeNull();
  });
});
