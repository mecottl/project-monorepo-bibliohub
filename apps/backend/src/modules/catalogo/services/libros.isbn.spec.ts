import { BadRequestException } from '@nestjs/common';
import { LibrosService } from './libros.service';

function crear(opciones: { existente?: unknown; metadatos?: unknown } = {}) {
  const repo = { findOne: jest.fn().mockResolvedValue(opciones.existente ?? null) };
  const lookup = { buscar: jest.fn().mockResolvedValue(opciones.metadatos ?? null) };
  const servicio = new LibrosService(
    repo as never,
    {} as never,
    {} as never,
    {} as never,
    lookup as never,
  );
  return { servicio, lookup };
}

describe('LibrosService.consultarIsbn', () => {
  it('rechaza un ISBN con formato inválido', async () => {
    const { servicio } = crear();
    await expect(servicio.consultarIsbn('abc')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('si el libro ya existe no consulta el servicio externo', async () => {
    const { servicio, lookup } = crear({
      existente: { id: 'l1', titulo: 'Misery', stockActual: 5 },
    });
    const r = await servicio.consultarIsbn('978-9754050134');
    expect(r.existente).toEqual({ id: 'l1', titulo: 'Misery', stockActual: 5 });
    expect(lookup.buscar).not.toHaveBeenCalled();
  });

  it('si no existe devuelve los metadatos, o null si el servicio no responde', async () => {
    const { servicio } = crear({ metadatos: { titulo: 'Dune' } });
    expect((await servicio.consultarIsbn('9780441172719')).metadatos).toEqual({ titulo: 'Dune' });
    expect((await crear().servicio.consultarIsbn('9780441172719')).metadatos).toBeNull();
  });
});

describe('LibrosService.actualizarPortadaDesdeUrl', () => {
  const { servicio } = crear();

  it.each([
    'http://books.google.com/x.jpg',
    'https://evil.example.com/x.jpg',
    'https://books.google.com.evil.com/x.jpg',
    'https://localhost:2077/api',
  ])('rechaza %s sin descargar nada', async (url) => {
    const fetchOriginal = global.fetch;
    global.fetch = jest.fn();
    await expect(servicio.actualizarPortadaDesdeUrl('id', url, 'http://h')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(global.fetch).not.toHaveBeenCalled();
    global.fetch = fetchOriginal;
  });
});
