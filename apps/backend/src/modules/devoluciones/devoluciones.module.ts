import { Module } from '@nestjs/common';
import { BitacoraModule } from '@modules/bitacora/bitacora.module';
import { ConfiguracionModule } from '@modules/configuracion/configuracion.module';
import { StripeModule } from '@infra/stripe/stripe.module';
import { PagoPresencialModule } from '@infra/pago-presencial/pago-presencial.module';
import { DevolucionesController } from './controllers/devoluciones.controller';
import { DevolucionesService } from './services/devoluciones.service';

@Module({
  imports: [BitacoraModule, ConfiguracionModule, StripeModule, PagoPresencialModule],
  controllers: [DevolucionesController],
  providers: [DevolucionesService],
  exports: [DevolucionesService],
})
export class DevolucionesModule {}
