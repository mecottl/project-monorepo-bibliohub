import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '@common/auth/roles.decorator';
import { CurrentUser } from '@common/auth/current-user.decorator';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { VentasService } from '../services/ventas.service';
import { CreateVentaDto } from '../dto/create-venta.dto';
import { QueryVentaDto } from '../dto/query-venta.dto';

@ApiTags('ventas')
@Controller('ventas')
export class VentasController {
  constructor(private readonly ventasService: VentasService) {}

  @Roles('admin', 'cajero')
  @Post()
  crear(@Body() dto: CreateVentaDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ventasService.crear(dto, user.id);
  }

  @Roles('admin', 'cajero')
  @Get()
  findAll(@Query() query: QueryVentaDto) {
    return this.ventasService.findAll(query);
  }

  // Historial de compras en tienda de un cliente puntual, para la ficha de cliente en
  // admin. Antes de ':id' para que 'cliente' no se interprete como un id de venta.
  @Roles('admin', 'cajero')
  @Get('cliente/:clienteId')
  listarPorCliente(@Param('clienteId') clienteId: string) {
    return this.ventasService.listarPorCliente(clienteId);
  }

  @Roles('admin', 'cajero')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ventasService.findOne(id);
  }

  @Roles('admin')
  @Post(':id/cancelar')
  cancelar(@Param('id') id: string) {
    return this.ventasService.cancelar(id);
  }
}
