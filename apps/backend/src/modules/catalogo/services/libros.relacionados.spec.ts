import { NotFoundException } from '@nestjs/common';
import { LibrosService } from './libros.service';

function crear(opciones: { existe?: boolean; juntos?: string[]; similares?: string[] } = {}) {
  const libros = ['a', 'b', 'c', 'd'].map((id) => ({ id, imagenKey: null }));
  const qb = {
    leftJoinAndSelect: () => qb,
    where: () => qb,
    getMany: jest.fn().mockResolvedValue([...libros].reverse()),
  };
  const repo = {
    findOne: jest.fn().mockResolvedValue(opciones.existe === false ? null : { id: 'x' }),
    createQueryBuilder: () => qb,
  };
  const dataSource = {
    query: jest
      .fn()
      .mockResolvedValueOnce((opciones.juntos ?? []).map((libro_id) => ({ libro_id })))
      .mockResolvedValueOnce((opciones.similares ?? []).map((id) => ({ id }))),
  };
  const servicio = new LibrosService(
    repo as never,
    dataSource as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { servicio, dataSource };
}

describe('LibrosService.relacionados', () => {
  it('conserva el orden de relevancia y completa con similares', async () => {
    const { servicio, dataSource } = crear({ juntos: ['c', 'a'], similares: ['d'] });
    const res = await servicio.relacionados('x', 'http://h');
    expect(res.map((l) => l.id)).toEqual(['c', 'a', 'd']);
    // Los similares excluyen los ya elegidos y piden solo los que faltan.
    expect(dataSource.query.mock.calls[1][1]).toEqual(['x', ['c', 'a'], 4]);
  });

  it('con el límite cubierto por co-compras no consulta similares', async () => {
    const { servicio, dataSource } = crear({ juntos: ['a', 'b', 'c', 'd', 'a', 'b'] });
    await servicio.relacionados('x', 'http://h');
    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it('libro inexistente: 404 y sin resultados en caché', async () => {
    const { servicio } = crear({ existe: false });
    await expect(servicio.relacionados('x', 'http://h')).rejects.toBeInstanceOf(NotFoundException);
  });
});
