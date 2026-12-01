import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/auth/roles.decorator';
import { PuntosService } from '../services/puntos.service';

@ApiTags('puntos')
@Controller('puntos')
export class PuntosController {
  constructor(private readonly puntos: PuntosService) {}

  // Nivel y puntos por vencer de un cliente (ficha del cliente en el panel).
  @Roles('admin', 'cajero')
  @Get('cliente/:id')
  deCliente(@Param('id', ParseUUIDPipe) id: string) {
    return this.puntos.info(id);
  }

  // Aplica ahora el vencimiento de puntos (también corre solo al arrancar y cada 6 horas).
  @Roles('admin')
  @Post('vencer')
  vencer() {
    return this.puntos.expirarVencidos();
  }
}
