import { PuntosService } from './puntos.service';

const dias = (n: number) => new Date(Date.now() - n * 86_400_000);

function crear(
  config: Record<string, number>,
  ganados: { fecha: Date; puntos: number }[],
  consumido: number,
  saldo: number,
) {
  const escrituras: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    if (q.startsWith('INSERT')) {
      escrituras.push({ sql: q, params });
      return [];
    }
    if (q.includes('SELECT DISTINCT cliente_id')) return [{ cliente_id: 'c1' }];
    if (q.includes("tipo = 'ganado' ORDER BY fecha")) return ganados;
    if (q.includes("tipo = 'canjeado'")) return [{ consumido: String(consumido) }];
    if (q.includes('FROM cliente')) return [{ puntos_saldo: saldo }];
    return [];
  });
  const dataSource = {
    query,
    transaction: jest.fn((fn: (m: { query: typeof query }) => unknown) => fn({ query })),
  };
  const configuracion = {
    valorNumerico: jest.fn(
      async (clave: string, porDefecto: number) => config[clave] ?? porDefecto,
    ),
  };
  const bitacora = { registrar: jest.fn() };
  const servicio = new PuntosService(
    dataSource as never,
    configuracion as never,
    bitacora as never,
  );
  return { servicio, escrituras, bitacora };
}

describe('PuntosService.expirarVencidos', () => {
  it('no hace nada si los puntos no caducan (0 días)', async () => {
    const { servicio, escrituras } = crear({ dias_expiracion_puntos: 0 }, [], 0, 0);
    expect(await servicio.expirarVencidos()).toEqual({ clientes: 0, puntos: 0 });
    expect(escrituras).toHaveLength(0);
  });

  it('descuenta como «Puntos vencidos» lo ganado hace más de N días que no se usó', async () => {
    const { servicio, escrituras, bitacora } = crear(
      { dias_expiracion_puntos: 90 },
      [
        { fecha: dias(120), puntos: 50 }, // vencido
        { fecha: dias(10), puntos: 30 }, // vigente
      ],
      20, // se gastaron 20 de los más antiguos
      60,
    );
    expect(await servicio.expirarVencidos()).toEqual({ clientes: 1, puntos: 30 });
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0].sql).toContain("'canjeado'");
    expect(escrituras[0].sql).toContain('Puntos vencidos');
    expect(escrituras[0].params).toEqual(['c1', 30]);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'vencer_puntos' }),
    );
  });

  it('nunca vence más que el saldo actual del cliente', async () => {
    const { servicio, escrituras } = crear(
      { dias_expiracion_puntos: 90 },
      [{ fecha: dias(200), puntos: 100 }],
      0,
      40,
    );
    expect(await servicio.expirarVencidos()).toEqual({ clientes: 1, puntos: 40 });
    expect(escrituras[0].params).toEqual(['c1', 40]);
  });
});
