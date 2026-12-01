import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import { ConfiguracionService } from '@modules/configuracion/services/configuracion.service';
import { CONFIG } from '@modules/configuracion/config-claves';
import { Inject, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, DataSource, SelectQueryBuilder } from 'typeorm';
import { Venta } from '../entities/venta.entity';
import { Libro } from '@modules/catalogo/entities/libro.entity';
import { ClientesService } from '@modules/clientes/services/clientes.service';
import {
  PAGO_PRESENCIAL,
  ResultadoCobro,
  type PagoPresencial,
} from '@infra/pago-presencial/pago-presencial.interface';
import { CreateVentaDto, IniciarCobroDto } from '../dto/create-venta.dto';
import { QueryVentaDto } from '../dto/query-venta.dto';
import { PaginatedVentas, VentaSegura } from '../interfaces/ventas.interface';

@Injectable()
export class VentasService {
  constructor(
    @InjectRepository(Venta)
    private readonly ventaRepository: Repository<Venta>,
    @InjectRepository(Libro)
    private readonly libroRepository: Repository<Libro>,
    private readonly dataSource: DataSource,
    private readonly clientesService: ClientesService,
    private readonly configuracion: ConfiguracionService,
    private readonly bitacora: BitacoraService,
    @Inject(PAGO_PRESENCIAL) private readonly pagoPresencial: PagoPresencial,
  ) {}

  // La lógica transaccional (validar stock, calcular subtotal/descuento/total,
  // descontar stock, registrar transaccion_puntos) ya vive en confirmar_venta_pos()
  // (ver db/bibliohub_estructura.sql) — se llama vía SQL crudo en vez de
  // reimplementarla en TypeORM, para no duplicar reglas de negocio ya probadas.
  async crear(dto: CreateVentaDto, empleadoId: string): Promise<VentaSegura> {
    if ((dto.puntosUsados ?? 0) > 0 && !dto.clienteTelefono) {
      throw new BadRequestException('No se pueden usar puntos sin especificar un cliente.');
    }
    // Control de efectivo: toda venta de mostrador se liga al turno abierto de quien cobra.
    const [turno] = await this.dataSource.query<{ id: string }[]>(
      'SELECT id FROM turno_caja WHERE empleado_id = $1 AND cerrado_en IS NULL',
      [empleadoId],
    );
    if (!turno) {
      throw new BadRequestException('Abre tu turno de caja antes de cobrar.');
    }
    if (dto.medioPago === 'tarjeta') await this.validarCobro(dto);

    // Cliente "solo teléfono": si el teléfono no existe todavía, se crea aquí mismo.
    // Reutiliza el helper que ClientesService ya tenía preparado para este módulo —
    // no duplicar la lógica de "buscar o crear por teléfono".
    let clienteId: string | null = null;
    if (dto.clienteTelefono) {
      const cliente = await this.clientesService.buscarOCrearPorTelefono(dto.clienteTelefono);
      clienteId = cliente.id;
    }

    const itemsSql = await this.itemsDesdeCatalogo(dto.items);

    if ((dto.puntosUsados ?? 0) > 0 && clienteId) {
      await this.validarPuntos(clienteId, dto.puntosUsados ?? 0, itemsSql);
    }

    let ventaId: string;
    try {
      const resultado = await this.dataSource.query(
        'SELECT confirmar_venta_pos($1, $2, $3, $4, $5::jsonb) AS id',
        [clienteId, empleadoId, dto.medioPago, dto.puntosUsados ?? 0, JSON.stringify(itemsSql)],
      );
      ventaId = resultado[0].id;
    } catch (error) {
      // Ya se cobró en la terminal pero la venta no se pudo registrar (p. ej. sin stock): se devuelve el dinero.
      if (dto.cobroId) await this.pagoPresencial.reembolsar(dto.cobroId);
      throw new BadRequestException(this.mensajeDesdePostgres(error));
    }

    await this.ventaRepository.update(ventaId, {
      turnoId: turno.id,
      ...(dto.cobroId ? { referenciaPago: dto.cobroId } : {}),
    });
    return this.findOne(ventaId);
  }

  // El precio de cada línea SIEMPRE sale del catálogo real (libro.precioVenta),
  // nunca de lo que mande el cliente HTTP — evita vender a un precio manipulado.
  private async itemsDesdeCatalogo(items: CreateVentaDto['items']) {
    const libros = await this.libroRepository.find({
      where: { id: In(items.map((item) => item.libroId)) },
    });
    const librosPorId = new Map(libros.map((libro) => [libro.id, libro]));

    return items.map((item) => {
      const libro = librosPorId.get(item.libroId);
      if (!libro) {
        throw new NotFoundException(`Libro con id ${item.libroId} no encontrado`);
      }
      if (!libro.activo) {
        throw new BadRequestException(`El libro "${libro.titulo}" no está activo para venta`);
      }
      return {
        libro_id: item.libroId,
        cantidad: item.cantidad,
        precio_unitario: libro.precioVenta,
      };
    });
  }

  // Total en centavos que se cobrará (mismo cálculo que confirmar_venta_pos). No crea clientes.
  private async totalCentavos(dto: IniciarCobroDto): Promise<number> {
    const itemsSql = await this.itemsDesdeCatalogo(dto.items);
    const subtotal = itemsSql.reduce((acc, i) => acc + i.cantidad * Number(i.precio_unitario), 0);
    const puntos = dto.puntosUsados ?? 0;
    if (puntos === 0) return Math.round(subtotal * 100);

    const info = dto.clienteTelefono
      ? await this.clientesService.consultarPorTelefono(dto.clienteTelefono)
      : null;
    if (!info?.existe || !info.id) {
      throw new BadRequestException('No se pueden usar puntos sin un cliente registrado.');
    }
    await this.validarPuntos(info.id, puntos, itemsSql);
    return Math.max(Math.round((subtotal - puntos * info.tasaCanje) * 100), 0);
  }

  async iniciarCobro(dto: IniciarCobroDto): Promise<{ cobroId: string; monto: number }> {
    const monto = await this.totalCentavos(dto);
    if (monto <= 0) {
      throw new BadRequestException('No hay nada que cobrar con tarjeta (total en cero).');
    }
    const cobroId = await this.pagoPresencial.iniciar(monto);
    return { cobroId, monto };
  }

  estadoCobro(cobroId: string): Promise<ResultadoCobro> {
    return this.pagoPresencial.estado(cobroId);
  }

  async cancelarCobro(cobroId: string): Promise<{ message: string }> {
    const { estado } = await this.pagoPresencial.estado(cobroId);
    if (estado === 'aprobado') {
      throw new BadRequestException('El cobro ya fue aprobado; no se puede cancelar.');
    }
    if (estado === 'pendiente') await this.pagoPresencial.cancelar(cobroId);
    return { message: 'Cobro cancelado.' };
  }

  // La venta con tarjeta solo se registra si el cobro está aprobado, por el monto exacto y sin usarse antes.
  private async validarCobro(dto: CreateVentaDto): Promise<void> {
    if (!dto.cobroId) {
      throw new BadRequestException('Falta el cobro de la terminal para pagar con tarjeta.');
    }
    if (await this.ventaRepository.exists({ where: { referenciaPago: dto.cobroId } })) {
      throw new BadRequestException('Ese cobro ya se usó en otra venta.');
    }
    const [cobro, esperado] = await Promise.all([
      this.pagoPresencial.estado(dto.cobroId),
      this.totalCentavos(dto),
    ]);
    if (cobro.estado !== 'aprobado') {
      throw new BadRequestException('El cobro con tarjeta no está aprobado.');
    }
    if (cobro.monto !== esperado) {
      throw new BadRequestException('El monto cobrado no coincide con el total de la venta.');
    }
  }

  // Los puntos no pueden exceder el saldo del cliente ni el valor de la venta (canjearlos de más se perderían).
  private async validarPuntos(
    clienteId: string,
    puntosUsados: number,
    items: { cantidad: number; precio_unitario: number }[],
  ): Promise<void> {
    const cliente = await this.clientesService.findOne(clienteId);
    if (puntosUsados > cliente.puntosSaldo) {
      throw new BadRequestException(
        `El cliente no tiene suficientes puntos (tiene ${cliente.puntosSaldo}, intentas usar ${puntosUsados}).`,
      );
    }

    const tasaCanje = await this.configuracion.valorNumerico(CONFIG.tasaPuntosCanje, 1);
    const subtotal = items.reduce((acc, i) => acc + i.cantidad * Number(i.precio_unitario), 0);
    if (puntosUsados * tasaCanje > subtotal) {
      throw new BadRequestException(
        'Se están usando más puntos de los necesarios para esta venta.',
      );
    }
  }

  async findAll(query: QueryVentaDto): Promise<PaginatedVentas> {
    const { clienteId, empleadoId, estado, fechaDesde, fechaHasta, page = 1, limit = 10 } = query;

    const qb: SelectQueryBuilder<Venta> = this.ventaRepository
      .createQueryBuilder('venta')
      .leftJoinAndSelect('venta.cliente', 'cliente')
      .leftJoinAndSelect('venta.empleado', 'empleado')
      .orderBy('venta.fecha', 'DESC');

    if (clienteId) {
      qb.andWhere('venta.clienteId = :clienteId', { clienteId });
    }

    if (empleadoId) {
      qb.andWhere('venta.empleadoId = :empleadoId', { empleadoId });
    }

    if (estado) {
      qb.andWhere('venta.estado = :estado', { estado });
    }

    if (fechaDesde) {
      qb.andWhere('venta.fecha >= :fechaDesde', { fechaDesde });
    }

    if (fechaHasta) {
      qb.andWhere('venta.fecha <= :fechaHasta', { fechaHasta });
    }

    qb.skip((page - 1) * limit).take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data: data.map((venta) => this.mapVenta(venta)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // Compras en tienda de un cliente (con detalle y libro), para "Mi cuenta".
  async listarPorCliente(clienteId: string): Promise<Venta[]> {
    return this.ventaRepository.find({
      where: { clienteId },
      relations: ['detalles', 'detalles.libro'],
      order: { fecha: 'DESC' },
    });
  }

  async obtenerDeCliente(clienteId: string, id: string): Promise<Venta> {
    const venta = await this.ventaRepository.findOne({
      where: { id, clienteId },
      relations: ['detalles', 'detalles.libro'],
    });
    if (!venta) {
      throw new NotFoundException('Compra no encontrada');
    }
    return venta;
  }

  async findOne(id: string): Promise<VentaSegura> {
    const venta = await this.ventaRepository.findOne({
      where: { id },
      relations: ['cliente', 'empleado', 'detalles', 'detalles.libro'],
    });

    if (!venta) {
      throw new NotFoundException(`Venta con id ${id} no encontrada`);
    }

    return this.mapVenta(venta);
  }

  // cancelar_venta() ya repone el stock, borra las transacciones de puntos de
  // esta venta y recalcula puntos_saldo desde transaccion_puntos — mismo
  // motivo que crear(): reutilizar la función SQL en vez de reimplementarla.
  async cancelar(id: string, empleadoId: string): Promise<{ message: string }> {
    const venta = await this.findOne(id);
    const [{ n }] = await this.dataSource.query<{ n: number }[]>(
      'SELECT COUNT(*)::int AS n FROM devolucion WHERE venta_id = $1',
      [id],
    );
    if (n > 0) {
      throw new BadRequestException(
        'La venta ya tiene devoluciones registradas y no se puede cancelar completa.',
      );
    }

    try {
      await this.dataSource.query('SELECT cancelar_venta($1)', [id]);
      // El dinero se devuelve en el turno de la venta si sigue abierto; si no, en el turno de quien cancela.
      await this.dataSource.query(
        `UPDATE venta SET turno_cancelacion_id = COALESCE(
           (SELECT id FROM turno_caja WHERE id = venta.turno_id AND cerrado_en IS NULL),
           (SELECT id FROM turno_caja WHERE empleado_id = $2 AND cerrado_en IS NULL))
         WHERE id = $1`,
        [id, empleadoId],
      );
    } catch (error) {
      throw new BadRequestException(this.mensajeDesdePostgres(error));
    }

    // Pagada con tarjeta en terminal: se devuelve el dinero al cliente.
    if (venta.referenciaPago) await this.pagoPresencial.reembolsar(venta.referenciaPago);

    await this.bitacora.registrar({
      accion: 'cancelar_venta',
      entidad: 'venta',
      entidadId: id,
      antes: { estado: venta.estado, total: Number(venta.total) },
      despues: { estado: 'cancelada' },
    });
    return { message: 'Venta cancelada correctamente.' };
  }

  // Los leftJoinAndSelect de cliente/empleado traen la entidad completa,
  // incluido passwordHash — nunca debe salir de la API (mismo motivo que
  // ClientesService.mapCliente).
  private mapVenta(venta: Venta): VentaSegura {
    const { cliente, empleado, ...resto } = venta;

    let clienteSeguro: VentaSegura['cliente'];
    if (cliente) {
      const { passwordHash: _clientePasswordHash, ...clienteSinPassword } = cliente;
      clienteSeguro = clienteSinPassword;
    } else {
      clienteSeguro = cliente;
    }

    const { passwordHash: _empleadoPasswordHash, ...empleadoSinPassword } = empleado;

    return { ...resto, cliente: clienteSeguro, empleado: empleadoSinPassword };
  }

  private mensajeDesdePostgres(error: unknown): string {
    if (error instanceof Error) {
      // node-postgres antepone "error: " al mensaje de un RAISE EXCEPTION.
      return error.message.replace(/^error:\s*/i, '');
    }
    return 'Error al procesar la venta.';
  }
}
