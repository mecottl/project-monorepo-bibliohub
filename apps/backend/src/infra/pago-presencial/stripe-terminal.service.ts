import { BadRequestException, Injectable } from '@nestjs/common';
import { StripeService } from '../stripe/stripe.service';
import { PagoPresencial, ResultadoCobro } from './pago-presencial.interface';

// Server-driven Stripe Terminal: el backend manda el cobro al lector registrado en
// STRIPE_TERMINAL_READER_ID y el frontend solo consulta el estado. Con un lector simulado
// (modo prueba) la tarjeta se "presenta" sola; con un lector real el cliente la acerca/inserta.
@Injectable()
export class StripeTerminalService implements PagoPresencial {
  constructor(private readonly stripe: StripeService) {}

  private get lectorId(): string {
    const id = process.env.STRIPE_TERMINAL_READER_ID;
    if (!id) {
      throw new BadRequestException(
        'La terminal de tarjeta no está configurada (falta STRIPE_TERMINAL_READER_ID)',
      );
    }
    return id;
  }

  async iniciar(montoCentavos: number): Promise<string> {
    const lectorId = this.lectorId; // antes de crear el cobro, para no dejar uno huérfano
    const api = this.stripe.api;
    const intent = await api.paymentIntents.create({
      amount: montoCentavos,
      currency: 'mxn',
      payment_method_types: ['card_present'],
      capture_method: 'automatic',
      metadata: { origen: 'pos' },
    });
    const lector = await api.terminal.readers.processPaymentIntent(lectorId, {
      payment_intent: intent.id,
    });
    if (lector.device_type.startsWith('simulated')) {
      await api.testHelpers.terminal.readers.presentPaymentMethod(lectorId, {});
    }
    return intent.id;
  }

  async estado(referencia: string): Promise<ResultadoCobro> {
    const intent = await this.stripe.api.paymentIntents.retrieve(referencia);
    const monto = intent.amount;
    if (intent.status === 'succeeded') return { estado: 'aprobado', monto };
    if (intent.status === 'canceled') return { estado: 'cancelado', monto };
    if (intent.last_payment_error) {
      return { estado: 'rechazado', monto, detalle: intent.last_payment_error.message };
    }
    return { estado: 'pendiente', monto };
  }

  async cancelar(referencia: string): Promise<void> {
    const api = this.stripe.api;
    await api.terminal.readers.cancelAction(this.lectorId).catch(() => undefined);
    await api.paymentIntents.cancel(referencia);
  }

  async reembolsar(referencia: string, montoCentavos?: number): Promise<void> {
    await this.stripe.api.refunds.create({
      payment_intent: referencia,
      ...(montoCentavos ? { amount: montoCentavos } : {}),
    });
  }
}
