import { BadRequestException } from '@nestjs/common';
import { ProveedoresService } from './proveedores.service';

function crear(filas: Record<string, unknown>[] = []) {
  const dataSource = { query: jest.fn().mockResolvedValue(filas) };
  const servicio = new ProveedoresService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    dataSource as never,
  );
  return { servicio, dataSource };
}

describe('ProveedoresService.historialPrecios', () => {
  it('exige proveedor o libro', async () => {
    const { servicio, dataSource } = crear();
    await expect(servicio.historialPrecios()).rejects.toBeInstanceOf(BadRequestException);
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('filtra por lo indicado y devuelve los precios como número', async () => {
    const { servicio, dataSource } = crear([
      { pedidoId: 'p1', titulo: 'X', precioCosto: '120.50' },
    ]);
    const res = await servicio.historialPrecios('prov-1');
    expect(dataSource.query.mock.calls[0][1]).toEqual(['prov-1', null]);
    expect(res[0].precioCosto).toBe(120.5);
    await servicio.historialPrecios(undefined, 'libro-1');
    expect(dataSource.query.mock.calls[1][1]).toEqual([null, 'libro-1']);
  });

  it('el SQL excluye pedidos cancelados', async () => {
    const { servicio, dataSource } = crear();
    await servicio.historialPrecios('prov-1');
    expect(dataSource.query.mock.calls[0][0]).toContain("pc.estado <> 'cancelado'");
  });
});
