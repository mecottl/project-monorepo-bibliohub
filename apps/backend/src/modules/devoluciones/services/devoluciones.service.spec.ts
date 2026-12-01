import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { DevolucionesService } from './devoluciones.service';

const admin = { id: 'a1', rol: 'admin', tipo: 'empleado', nombre: 'Admin' } as AuthenticatedUser;
const cajero = { id: 'c1', rol: 'cajero', tipo: 'empleado', nombre: 'Ana' } as AuthenticatedUser;

interface Escenario {
  venta?: Record<string, unknown>;
  pedido?: Record<string, unknown>;
  turno?: boolean;
}

// Base de datos simulada: responde según el texto de la consulta y guarda las escrituras.
function crear({ venta, pedido, turno = true }: Escenario) {
  const escrituras: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    if (/^(INSERT|UPDATE)/i.test(q.trim()) && !/RETURNING/i.test(q)) {
      escrituras.push({ sql: q, params });
      return [];
    }
    if (q.includes('FROM venta WHERE id')) return venta ? [venta] : [];
    if (q.includes('FROM pedido_linea WHERE id')) return pedido ? [pedido] : [];
    if (q.includes('FROM detalle_venta') || q.includes('FROM detalle_pedido_linea')) {
      return [{ libro_id: 'l1', titulo: 'Dune', cantidad: 3, precio: '100', devuelta: 0 }];
    }
    if (q.includes('SUM(monto)') && q.includes('FROM devolucion')) {
      return [{ monto: '0', puntos: '0' }];
    }
    if (q.includes('FROM cliente')) return [{ puntos_saldo: 100 }];
    if (q.includes('FROM turno_caja')) return turno ? [{ id: 't1' }] : [];
    if (q.includes('SELECT stock_actual FROM libro')) return [{ stock_actual: 6 }];
    return [];
  });
  const manager = { query };
  const dataSource = {
    manager,
    query,
    transaction: jest.fn((fn: (m: typeof manager) => Promise<unknown>) => fn(manager)),
  };
  const bitacora = { registrar: jest.fn() };
  const configuracion = { valorNumerico: jest.fn().mockResolvedValue(15) };
  const stripe = { api: { refunds: { create: jest.fn() } } };
  const terminal = { reembolsar: jest.fn() };
  const servicio = new DevolucionesService(
    dataSource as never,
    bitacora as never,
    configuracion as never,
    stripe as never,
    terminal as never,
  );
  return { servicio, escrituras, bitacora, stripe, terminal };
}

const ventaBase = (extra: Record<string, unknown> = {}) => ({
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  cliente_id: 'cli1',
  estado: 'completada',
  fecha: new Date(),
  subtotal: '300',
  descuento_puntos: '0',
  puntos_ganados: 30,
  medio_pago: 'efectivo',
  referencia_pago: null,
  ...extra,
});

describe('DevolucionesService.crear', () => {
  it('venta en efectivo: repone stock con movimiento, revierte puntos y la liga al turno', async () => {
    const { servicio, escrituras, bitacora } = crear({ venta: ventaBase() });
    await servicio.crear(
      { ventaId: 'aaaaaaaa-0000-0000-0000-000000000001', items: [{ libroId: 'l1', cantidad: 1 }] },
      cajero,
    );
    const devolucion = escrituras.find((e) => e.sql.startsWith('INSERT INTO devolucion '))!;
    expect(devolucion.params.slice(4, 7)).toEqual([100, 'efectivo', 10]); // monto, medio, puntos
    expect(devolucion.params[8]).toBe('t1'); // turno de caja
    expect(escrituras.some((e) => e.sql.includes('INSERT INTO movimiento_inventario'))).toBe(true);
    const mov = escrituras.find((e) => e.sql.includes('INSERT INTO movimiento_inventario'))!;
    expect(mov.params.slice(2, 5)).toEqual([1, 6, 7]); // cantidad, stock anterior, stock nuevo
    expect(escrituras.some((e) => e.sql.includes('INSERT INTO transaccion_puntos'))).toBe(true);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'registrar_devolucion' }),
    );
  });

  it('efectivo sin turno abierto se rechaza', async () => {
    const { servicio, escrituras } = crear({ venta: ventaBase(), turno: false });
    await expect(
      servicio.crear({ ventaId: 'x', items: [{ libroId: 'l1', cantidad: 1 }] }, cajero),
    ).rejects.toThrow(/Abre tu turno/);
    expect(escrituras).toHaveLength(0);
  });

  it('venta con tarjeta reembolsa en la terminal solo el monto devuelto, en centavos', async () => {
    const { servicio, terminal } = crear({
      venta: ventaBase({ medio_pago: 'tarjeta', referencia_pago: 'pi_123' }),
    });
    await servicio.crear({ ventaId: 'x', items: [{ libroId: 'l1', cantidad: 2 }] }, cajero);
    expect(terminal.reembolsar).toHaveBeenCalledWith('pi_123', 20000);
  });

  it('pedido entregado y pagado reembolsa por Stripe con clave de idempotencia', async () => {
    const { servicio, stripe } = crear({
      pedido: {
        id: 'bbbbbbbb-0000-0000-0000-000000000002',
        cliente_id: 'cli1',
        estado: 'entregado',
        estado_pago: 'pagado',
        fecha: new Date(),
        subtotal: '300',
        descuento_puntos: '0',
        puntos_ganados: 30,
        stripe_payment_intent_id: 'pi_online',
      },
    });
    await servicio.crear({ pedidoId: 'x', items: [{ libroId: 'l1', cantidad: 1 }] }, admin);
    const [cuerpo, opciones] = stripe.api.refunds.create.mock.calls[0];
    expect(cuerpo).toEqual({ payment_intent: 'pi_online', amount: 10000 });
    expect(opciones.idempotencyKey).toMatch(/^devolucion-/);
  });

  it('rechaza ventas canceladas, pedidos sin entregar y compras fuera del plazo', async () => {
    const dto = { ventaId: 'x', items: [{ libroId: 'l1', cantidad: 1 }] };
    await expect(
      crear({ venta: ventaBase({ estado: 'cancelada' }) }).servicio.crear(dto, cajero),
    ).rejects.toThrow(/cancelada/);
    await expect(
      crear({
        venta: ventaBase({ fecha: new Date(Date.now() - 16 * 86_400_000) }),
      }).servicio.crear(dto, cajero),
    ).rejects.toThrow(/plazo de devolución/);
    await expect(
      crear({
        pedido: { ...ventaBase(), estado: 'enviado', estado_pago: 'pagado' },
      }).servicio.crear({ pedidoId: 'x', items: dto.items }, admin),
    ).rejects.toThrow(/ya entregados/);
  });

  it('el cajero no puede devolver pedidos en línea y hay que indicar un solo origen', async () => {
    const { servicio } = crear({});
    await expect(
      servicio.crear({ pedidoId: 'x', items: [{ libroId: 'l1', cantidad: 1 }] }, cajero),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      servicio.crear({ items: [{ libroId: 'l1', cantidad: 1 }] }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
