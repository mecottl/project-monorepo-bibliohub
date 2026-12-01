import { Module } from '@nestjs/common';
import { BitacoraModule } from '@modules/bitacora/bitacora.module';
import { CajaController } from './controllers/caja.controller';
import { CajaService } from './services/caja.service';

@Module({
  imports: [BitacoraModule],
  controllers: [CajaController],
  providers: [CajaService],
})
export class CajaModule {}
