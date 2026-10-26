import { BadRequestException } from '@nestjs/common';
import type { StripeService } from '../stripe/stripe.service';
import { StripeTerminalService } from './stripe-terminal.service';

describe('StripeTerminalService', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  const conIntent = (intent: object) =>
    new StripeTerminalService({
      api: { paymentIntents: { retrieve: jest.fn().mockResolvedValue(intent) } },
    } as unknown as StripeService);

  it('traduce el estado del PaymentIntent al del cobro', async () => {
    const base = { amount: 15000 };
    expect(await conIntent({ ...base, status: 'succeeded' }).estado('pi')).toEqual({
      estado: 'aprobado',
      monto: 15000,
    });
    expect((await conIntent({ ...base, status: 'canceled' }).estado('pi')).estado).toBe(
      'cancelado',
    );
    expect(
      await conIntent({
        ...base,
        status: 'requires_payment_method',
        last_payment_error: { message: 'Tarjeta declinada' },
      }).estado('pi'),
    ).toEqual({ estado: 'rechazado', monto: 15000, detalle: 'Tarjeta declinada' });
    expect(
      (await conIntent({ ...base, status: 'requires_payment_method' }).estado('pi')).estado,
    ).toBe('pendiente');
  });

  it('sin STRIPE_TERMINAL_READER_ID falla con un mensaje claro', async () => {
    delete process.env.STRIPE_TERMINAL_READER_ID;
    const servicio = new StripeTerminalService({
      api: { paymentIntents: { create: jest.fn().mockResolvedValue({ id: 'pi' }) } },
    } as unknown as StripeService);
    await expect(servicio.iniciar(1000)).rejects.toThrow(BadRequestException);
  });
});
