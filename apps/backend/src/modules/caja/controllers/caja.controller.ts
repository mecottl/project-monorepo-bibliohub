import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/auth/roles.decorator';
import { CurrentUser } from '@common/auth/current-user.decorator';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { CajaService } from '../services/caja.service';
import { AbrirTurnoDto, CerrarTurnoDto, QueryTurnosDto } from '../dto/caja.dto';

@ApiTags('caja')
@Controller('caja')
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  @Roles('admin', 'cajero')
  @Get('turno-actual')
  async turnoActual(@CurrentUser() user: AuthenticatedUser) {
    // Un objeto con `turno` (en vez de null) para que la respuesta siempre sea JSON.
    return { turno: await this.caja.turnoActual(user.id) };
  }

  @Roles('admin', 'cajero')
  @Post('turnos')
  abrir(@Body() dto: AbrirTurnoDto, @CurrentUser() user: AuthenticatedUser) {
    return this.caja.abrir(user.id, dto.fondoInicial);
  }

  @Roles('admin', 'cajero')
  @Get('turnos')
  listar(@Query() query: QueryTurnosDto, @CurrentUser() user: AuthenticatedUser) {
    return this.caja.listar(user, query);
  }

  @Roles('admin', 'cajero')
  @Get('turnos/:id')
  obtener(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.caja.obtener(id, user);
  }

  @Roles('admin', 'cajero')
  @Post('turnos/:id/cerrar')
  cerrar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CerrarTurnoDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.caja.cerrar(id, user, dto.efectivoContado, dto.notas);
  }
}
