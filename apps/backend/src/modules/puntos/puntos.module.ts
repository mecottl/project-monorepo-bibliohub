import { Module } from '@nestjs/common';
import { BitacoraModule } from '@modules/bitacora/bitacora.module';
import { ConfiguracionModule } from '@modules/configuracion/configuracion.module';
import { PuntosController } from './controllers/puntos.controller';
import { PuntosService } from './services/puntos.service';

@Module({
  imports: [BitacoraModule, ConfiguracionModule],
  controllers: [PuntosController],
  providers: [PuntosService],
  exports: [PuntosService],
})
export class PuntosModule {}
