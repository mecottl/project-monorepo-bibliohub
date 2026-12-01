import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { CajaService } from './caja.service';

const cajero = { id: 'e1', rol: 'cajero', tipo: 'empleado', nombre: 'Ana' } as AuthenticatedUser;
const admin = { id: 'a1', rol: 'admin', tipo: 'empleado', nombre: 'Admin' } as AuthenticatedUser;

const filaResumen = (extra: Record<string, unknown> = {}) => ({
  efectivo: '1000.00',
  tarjeta: '300.00',
  devoluciones: '120.50',
  num: 7,
  fondo: '500.00',
  ...extra,
});

const filaTurno = (extra: Record<string, unknown> = {}) => ({
  id: 't1',
  empleado_id: 'e1',
  empleado_nombre: 'Ana',
  abierto_en: new Date('2026-12-01T09:00:00Z'),
  cerrado_en: null,
  fondo_inicial: '500.00',
  efectivo_contado: null,
  efectivo_esperado: null,
  diferencia: null,
  ventas_efectivo: null,
  ventas_tarjeta: null,
  devoluciones_efectivo: null,
  num_ventas: null,
  notas: null,
  ...extra,
});

function crear(respuestas: unknown[][]) {
  const query = jest.fn();
  respuestas.forEach((r) => query.mockResolvedValueOnce(r));
  const dataSource = {
    query,
    transaction: jest.fn((fn: (m: { query: jest.Mock }) => Promise<void>) => fn({ query })),
  };
  const bitacora = { registrar: jest.fn() };
  return { servicio: new CajaService(dataSource as never, bitacora as never), query, bitacora };
}

describe('CajaService', () => {
  it('el efectivo esperado es fondo + ventas en efectivo − devoluciones', async () => {
    const { servicio } = crear([[filaResumen()]]);
    const r = await servicio.resumen('t1');
    expect(r).toEqual({
      numVentas: 7,
      ventasEfectivo: 1000,
      ventasTarjeta: 300,
      devolucionesEfectivo: 120.5,
      efectivoEsperado: 1379.5,
    });
  });

  it('al cerrar guarda el esperado y la diferencia (contado − esperado)', async () => {
    const { servicio, query, bitacora } = crear([
      [{ empleado_id: 'e1', cerrado_en: null }], // SELECT ... FOR UPDATE
      [filaResumen()], // resumen
      [], // UPDATE
      [filaTurno({ cerrado_en: new Date(), efectivo_contado: '1370.00' })], // obtener
    ]);
    await servicio.cerrar('t1', cajero, 1370, '  faltó cambio ');
    const [sql, params] = query.mock.calls[2];
    expect(sql).toContain('UPDATE turno_caja');
    expect(params).toEqual(['t1', 1370, 1379.5, -9.5, 1000, 300, 120.5, 7, 'faltó cambio']);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'cerrar_turno_caja' }),
    );
  });

  it('un cajero no puede cerrar el turno de otro, pero el admin sí', async () => {
    const ajeno = [{ empleado_id: 'otro', cerrado_en: null }];
    await expect(crear([ajeno]).servicio.cerrar('t1', cajero, 0)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const { servicio } = crear([
      ajeno,
      [filaResumen()],
      [],
      [
        filaTurno({
          cerrado_en: new Date(),
          efectivo_contado: '1379.50',
          efectivo_esperado: '1379.50',
        }),
      ],
    ]);
    await expect(servicio.cerrar('t1', admin, 1379.5)).resolves.toBeDefined();
  });

  it('no se puede cerrar dos veces un turno', async () => {
    const cerrado = [{ empleado_id: 'e1', cerrado_en: new Date() }];
    await expect(crear([cerrado]).servicio.cerrar('t1', cajero, 0)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('abrir con un turno ya abierto devuelve conflicto', async () => {
    const { servicio, query } = crear([]);
    query.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: '23505' }));
    await expect(servicio.abrir('e1', 500)).rejects.toBeInstanceOf(ConflictException);
  });

  it('el cajero solo lista sus turnos aunque pida otro empleado; el admin puede filtrar', async () => {
    const lista = (u: AuthenticatedUser) => {
      const { servicio, query } = crear([[{ total: 0 }], []]);
      return servicio.listar(u, { empleadoId: 'otro' }).then(() => query.mock.calls[0][1]);
    };
    expect(await lista(cajero)).toEqual(['e1']);
    expect(await lista(admin)).toEqual(['otro']);
  });
});
