import { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import {
  OcultarDatosInternosInterceptor,
  sinCamposInternos,
} from './ocultar-datos-internos.interceptor';

const libro = {
  id: 'l1',
  titulo: 'Libro',
  precioVenta: '100.00',
  precioCosto: '60.00',
  stockActual: 3,
  stockMinimo: 5,
  creado: new Date('2026-01-01'),
};

function contexto(usuario?: { tipo: string; rol: string }) {
  return { switchToHttp: () => ({ getRequest: () => ({ user: usuario }) }) } as ExecutionContext;
}

async function responder(usuario: { tipo: string; rol: string } | undefined, cuerpo: unknown) {
  const interceptor = new OcultarDatosInternosInterceptor();
  return lastValueFrom(interceptor.intercept(contexto(usuario), { handle: () => of(cuerpo) }));
}

describe('OcultarDatosInternosInterceptor', () => {
  it('un visitante sin sesión no recibe el costo ni el stock mínimo', async () => {
    const res = (await responder(undefined, { data: [libro], total: 1 })) as {
      data: Record<string, unknown>[];
    };
    expect(res.data[0]).not.toHaveProperty('precioCosto');
    expect(res.data[0]).not.toHaveProperty('stockMinimo');
    expect(res.data[0]).toMatchObject({ id: 'l1', precioVenta: '100.00', stockActual: 3 });
  });

  it('un cliente tampoco, aunque el libro venga anidado (carrito, pedidos)', async () => {
    const res = (await responder(
      { tipo: 'cliente', rol: 'cliente' },
      { items: [{ cantidad: 2, libro }], detalles: [{ libro }] },
    )) as { items: { libro: object }[]; detalles: { libro: object }[] };
    expect(res.items[0].libro).not.toHaveProperty('precioCosto');
    expect(res.detalles[0].libro).not.toHaveProperty('precioCosto');
    expect(res.items[0]).toMatchObject({ cantidad: 2 });
  });

  it.each(['admin', 'cajero'])('un %s recibe la respuesta completa', async (rol) => {
    const res = await responder({ tipo: 'empleado', rol }, libro);
    expect(res).toBe(libro);
  });

  it('conserva fechas, nulos y valores simples', () => {
    const fecha = new Date('2026-02-02');
    expect(sinCamposInternos({ fecha, nada: null, n: 1, t: 'x' })).toEqual({
      fecha,
      nada: null,
      n: 1,
      t: 'x',
    });
    expect(sinCamposInternos('texto')).toBe('texto');
  });
});
