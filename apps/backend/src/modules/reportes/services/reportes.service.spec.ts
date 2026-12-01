import { DataSource } from 'typeorm';
import { ReportesService } from './reportes.service';

const servicioCon = (respuestas: unknown[][]) => {
  const query = jest.fn();
  respuestas.forEach((r) => query.mockResolvedValueOnce(r));
  return { servicio: new ReportesService({ query } as unknown as DataSource), query };
};

describe('ReportesService', () => {
  it('resumenVentas calcula el promedio y convierte los importes', async () => {
    const { servicio } = servicioCon([
      [{ ventas: 4, monto: '1000.00' }],
      [{ titulo: 'Dune', unidades: 3, ingresos: '450.00' }],
    ]);
    const r = await servicio.resumenVentas('2026-09-01', '2026-09-30');
    expect(r.promedio).toBe(250);
    expect(r.masVendidos).toEqual([{ titulo: 'Dune', unidades: 3, ingresos: 450 }]);
  });

  it('resumenVentas sin ventas no divide entre cero', async () => {
    const { servicio } = servicioCon([[{ ventas: 0, monto: '0' }], []]);
    expect((await servicio.resumenVentas()).promedio).toBe(0);
  });

  it('rotacionInventario filtra por género solo si se pide y excluye cancelados', async () => {
    const { servicio, query } = servicioCon([
      [{ id: '1', titulo: 'A', valorInventario: '120.50', unidadesVendidas: 0 }],
      [],
    ]);
    const filas = await servicio.rotacionInventario('2026-09-01', '2026-09-30', 'cat-1');
    expect(filas[0].valorInventario).toBe(120.5);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('l.categoria_id = $3');
    expect(sql).toContain("p.estado <> 'cancelado'");
    expect(sql).toContain("v.estado = 'completada'");
    expect(params).toEqual(['2026-09-01', '2026-09-30', 'cat-1']);

    await servicio.rotacionInventario();
    expect(query.mock.calls[1][0]).not.toContain('categoria_id = $3');
  });

  it('clientesActivos calcula el saldo desde transaccion_puntos y limita a 10', async () => {
    const { servicio, query } = servicioCon([[]]);
    await servicio.clientesActivos();
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('FROM transaccion_puntos');
    expect(sql).not.toContain('puntos_saldo');
    expect(params).toEqual([10]);
  });
});
