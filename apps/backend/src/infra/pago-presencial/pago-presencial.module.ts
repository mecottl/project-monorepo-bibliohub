import { Module } from '@nestjs/common';
import { StripeModule } from '../stripe/stripe.module';
import { PAGO_PRESENCIAL } from './pago-presencial.interface';
import { StripeTerminalService } from './stripe-terminal.service';

// Para cambiar de terminal (p. ej. Clip) basta con implementar PagoPresencial y apuntar aquí.
@Module({
  imports: [StripeModule],
  providers: [{ provide: PAGO_PRESENCIAL, useClass: StripeTerminalService }],
  exports: [PAGO_PRESENCIAL],
})
export class PagoPresencialModule {}
