import { BadRequestException } from '@nestjs/common';
import { CheckoutService } from './checkout.service';

const metadata = {
  clienteId: 'cli-1',
  direccionId: '',
  tipoEntrega: 'recoger_en_tienda',
  puntosUsados: '20',
};
const intent = { id: 'pi_1', metadata, status: 'succeeded' };

function crear(opciones: { existente?: { id: string } | null; eventoTipo?: string } = {}) {
  const pedidoRepo = {
    findOne: jest.fn().mockResolvedValue(opciones.existente ?? null),
    update: jest.fn().mockResolvedValue(undefined),
  };
  const dataSource = { query: jest.fn().mockResolvedValue([{ id: 'pedido-1' }]) };
  const stripe = {
    construirEvento: jest.fn().mockReturnValue({
      type: opciones.eventoTipo ?? 'payment_intent.succeeded',
      data: { object: intent },
    }),
    api: { paymentIntents: { retrieve: jest.fn().mockResolvedValue(intent) } },
  };
  const servicio = new CheckoutService(
    {} as never,
    {} as never,
    {} as never,
    pedidoRepo as never,
    {} as never,
    stripe as never,
    dataSource as never,
    { obtenerOCrearCustomer: jest.fn().mockResolvedValue('cus_1') } as never,
  );
  return { servicio, pedidoRepo, dataSource, stripe };
}

describe('CheckoutService (pago)', () => {
  it('un evento que no es payment_intent.succeeded se ignora', async () => {
    const { servicio, dataSource } = crear({ eventoTipo: 'charge.refunded' });
    await servicio.manejarWebhook(Buffer.from('{}'), 'firma');
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('un pago fallido solo se registra: no crea pedido', async () => {
    const { servicio, dataSource, pedidoRepo } = crear({
      eventoTipo: 'payment_intent.payment_failed',
    });
    await servicio.manejarWebhook(Buffer.from('{}'), 'firma');
    expect(dataSource.query).not.toHaveBeenCalled();
    expect(pedidoRepo.update).not.toHaveBeenCalled();
  });

  it('el webhook crea el pedido con la función SQL y marca el pago', async () => {
    const { servicio, dataSource, pedidoRepo } = crear();
    await servicio.manejarWebhook(Buffer.from('{}'), 'firma');
    expect(dataSource.query).toHaveBeenCalledWith(
      'SELECT confirmar_pedido_linea($1, $2, $3, $4) AS id',
      ['cli-1', null, 'recoger_en_tienda', 20],
    );
    expect(pedidoRepo.update).toHaveBeenCalledWith(
      'pedido-1',
      expect.objectContaining({ stripePaymentIntentId: 'pi_1', estadoPago: 'pagado' }),
    );
  });

  it('es idempotente: si el pago ya se procesó no vuelve a crear el pedido', async () => {
    const { servicio, dataSource } = crear({ existente: { id: 'pedido-previo' } });
    expect(await servicio.confirmarPago('cli-1', 'pi_1')).toEqual({ pedidoId: 'pedido-previo' });
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('confirmarPago rechaza un pago de otro cliente o no confirmado', async () => {
    const { servicio, stripe } = crear();
    await expect(servicio.confirmarPago('otro', 'pi_1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    stripe.api.paymentIntents.retrieve.mockResolvedValue({
      ...intent,
      status: 'requires_payment_method',
    });
    await expect(servicio.confirmarPago('cli-1', 'pi_1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('CheckoutService (totales previos y cobro con tarjeta guardada)', () => {
  function armar(opciones: { saldo?: number; totalSql?: number } = {}) {
    const clienteRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 'cli-1', puntosSaldo: opciones.saldo ?? 10 }),
    };
    const carritoRepo = { findOne: jest.fn().mockResolvedValue({ id: 'car-1' }) };
    const itemRepo = {
      find: jest.fn().mockResolvedValue([{ cantidad: 1, libro: { stockActual: 5, titulo: 'L' } }]),
    };
    const dataSource = {
      query: jest.fn().mockResolvedValue([
        {
          subtotal: '100',
          descuento_puntos: '0',
          costo_envio: '0',
          total: String(opciones.totalSql ?? 100),
          puntos_ganados: '10',
        },
      ]),
    };
    const stripe = {
      api: {
        paymentMethods: { retrieve: jest.fn().mockResolvedValue({ customer: 'cus_1' }) },
        paymentIntents: { create: jest.fn().mockResolvedValue({ client_secret: 'sec_1' }) },
      },
    };
    const servicio = new CheckoutService(
      carritoRepo as never,
      itemRepo as never,
      clienteRepo as never,
      {} as never,
      {} as never,
      stripe as never,
      dataSource as never,
      { obtenerOCrearCustomer: jest.fn().mockResolvedValue('cus_1') } as never,
    );
    return { servicio, stripe };
  }

  it('totalesPrevios devuelve los totales sin crear ningún cobro', async () => {
    const { servicio, stripe } = armar();
    const t = await servicio.totalesPrevios('cli-1', {
      tipoEntrega: 'recoger_en_tienda',
      puntosUsados: 0,
    });
    expect(t).toMatchObject({ subtotal: 100, total: 100, puntosGanados: 10 });
    expect(stripe.api.paymentIntents.create).not.toHaveBeenCalled();
  });

  it('totalesPrevios rechaza más puntos que el saldo', async () => {
    const { servicio } = armar({ saldo: 3 });
    await expect(
      servicio.totalesPrevios('cli-1', { tipoEntrega: 'recoger_en_tienda', puntosUsados: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('el cobro cuelga del Customer y usa la tarjeta guardada indicada', async () => {
    const { servicio, stripe } = armar();
    await servicio.iniciarCheckout('cli-1', {
      tipoEntrega: 'recoger_en_tienda',
      metodoPagoId: 'pm_1',
    });
    expect(stripe.api.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({ customer: 'cus_1', payment_method: 'pm_1', amount: 10000 }),
    );
  });

  it('rechaza una tarjeta que no es del cliente', async () => {
    const { servicio, stripe } = armar();
    stripe.api.paymentMethods.retrieve.mockResolvedValue({ customer: 'cus_otro' });
    await expect(
      servicio.iniciarCheckout('cli-1', { tipoEntrega: 'recoger_en_tienda', metodoPagoId: 'pm_x' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('con guardarTarjeta pide setup_future_usage', async () => {
    const { servicio, stripe } = armar();
    await servicio.iniciarCheckout('cli-1', {
      tipoEntrega: 'recoger_en_tienda',
      guardarTarjeta: true,
    });
    expect(stripe.api.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({ setup_future_usage: 'off_session' }),
    );
  });
});

describe('CheckoutService (invitado)', () => {
  const dto = {
    telefono: '9991234567',
    tipoEntrega: 'recoger_en_tienda' as const,
    items: [{ libroId: 'l-1', cantidad: 1 }],
  };

  function crearInvitado(cliente: object | null) {
    const clienteRepo = { findOne: jest.fn().mockResolvedValue(cliente), save: jest.fn() };
    const servicio = new CheckoutService(
      {} as never,
      {} as never,
      clienteRepo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    return { servicio, clienteRepo };
  }

  it('exige dirección cuando el envío es a domicilio', async () => {
    const { servicio, clienteRepo } = crearInvitado(null);
    await expect(
      servicio.iniciarCheckoutInvitado({ ...dto, tipoEntrega: 'envio_a_domicilio' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(clienteRepo.findOne).not.toHaveBeenCalled();
  });
});
