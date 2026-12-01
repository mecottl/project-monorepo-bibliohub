import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/auth/roles.decorator';
import { CurrentUser } from '@common/auth/current-user.decorator';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { DevolucionesService } from '../services/devoluciones.service';
import { CrearDevolucionDto } from '../dto/devolucion.dto';

@ApiTags('devoluciones')
@Controller('devoluciones')
export class DevolucionesController {
  constructor(private readonly devoluciones: DevolucionesService) {}

  // El cajero registra devoluciones de ventas en tienda; las de pedidos en línea, solo el admin.
  @Roles('admin', 'cajero')
  @Post()
  crear(@Body() dto: CrearDevolucionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.devoluciones.crear(dto, user);
  }

  @Roles('admin', 'cajero')
  @Get('venta/:id')
  deVenta(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.devoluciones.disponible('venta', id, user);
  }

  @Roles('admin')
  @Get('pedido/:id')
  dePedido(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.devoluciones.disponible('pedido', id, user);
  }
}
