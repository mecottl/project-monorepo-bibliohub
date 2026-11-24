import { StripeService } from '@infra/stripe/stripe.service';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import Stripe from 'stripe';
import { Carrito } from '@modules/carrito/entities/carrito.entity';
import { ItemCarrito } from '@modules/carrito/entities/item-carrito.entity';
import { Cliente } from '@modules/clientes/entities/cliente.entity';
import { Libro } from '@modules/catalogo/entities/libro.entity';
import { PedidoLinea } from '../entities/pedido-linea.entity';
import { CheckoutDto } from '../dto/checkout.dto';
import { InvitadoCheckoutDto, ItemInvitadoDto } from '../dto/invitado-checkout.dto';
import { IniciarCheckoutResult, TotalesCheckout } from '../interfaces/pedidos.interface';
import { DireccionesService } from './direcciones.service';
import { CuentaService } from '@modules/cuenta/services/cuenta.service';
import { TotalesCheckoutDto } from '../dto/checkout.dto';

// Cobro (Stripe) y creación del pedido: checkout, webhook y confirmación de pago.
@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);

  constructor(
    @InjectRepository(Carrito)
    private readonly carritoRepository: Repository<Carrito>,
    @InjectRepository(ItemCarrito)
    private readonly itemCarritoRepository: Repository<ItemCarrito>,
    @InjectRepository(Cliente)
    private readonly clienteRepository: Repository<Cliente>,
    @InjectRepository(PedidoLinea)
    private readonly pedidoRepository: Repository<PedidoLinea>,
    private readonly direcciones: DireccionesService,
    private readonly stripe: StripeService,
    private readonly dataSource: DataSource,
    private readonly cuenta: CuentaService,
  ) {}

  // Vista previa de totales (con puntos) para el paso de pago; no crea ningún cobro.
  async totalesPrevios(clienteId: string, dto: TotalesCheckoutDto): Promise<TotalesCheckout> {
    const cliente = await this.clienteRepository.findOne({ where: { id: clienteId } });
    if (!cliente) {
      throw new NotFoundException('Cliente no encontrado');
    }
    const puntosUsados = dto.puntosUsados ?? 0;
    if (puntosUsados > cliente.puntosSaldo) {
      throw new BadRequestException(
        `No tienes suficientes puntos (tienes ${cliente.puntosSaldo}, intentas usar ${puntosUsados})`,
      );
    }
    return this.calcularTotales(clienteId, dto.tipoEntrega, puntosUsados);
  }

  async iniciarCheckout(
    clienteId: string,
    dto: CheckoutDto,
    contacto?: { telefono?: string; email?: string },
  ): Promise<IniciarCheckoutResult> {
    const cliente = await this.clienteRepository.findOne({ where: { id: clienteId } });
    if (!cliente) {
      throw new NotFoundException('Cliente no encontrado');
    }

    const puntosUsados = dto.puntosUsados ?? 0;
    if (puntosUsados > cliente.puntosSaldo) {
      throw new BadRequestException(
        `No tienes suficientes puntos (tienes ${cliente.puntosSaldo}, intentas usar ${puntosUsados})`,
      );
    }

    if (dto.tipoEntrega === 'envio_a_domicilio') {
      await this.direcciones.buscarDireccionPropia(clienteId, dto.direccionId!);
    }

    const totales = await this.calcularTotales(clienteId, dto.tipoEntrega, puntosUsados);

    if (totales.total <= 0) {
      throw new BadRequestException('El total del pedido debe ser mayor a cero');
    }

    // El cobro cuelga del Customer del cliente para poder pagar con (y guardar) tarjetas.
    const customerId = await this.cuenta.obtenerOCrearCustomer(clienteId);
    if (dto.metodoPagoId) {
      const metodo = await this.stripe.api.paymentMethods.retrieve(dto.metodoPagoId);
      if (metodo.customer !== customerId) {
        throw new BadRequestException('La tarjeta seleccionada no pertenece a tu cuenta');
      }
    }

    const paymentIntent = await this.stripe.api.paymentIntents.create({
      amount: Math.round(totales.total * 100),
      currency: 'mxn',
      customer: customerId,
      ...(dto.metodoPagoId ? { payment_method: dto.metodoPagoId } : {}),
      ...(dto.guardarTarjeta && !dto.metodoPagoId
        ? { setup_future_usage: 'off_session' as const }
        : {}),
      metadata: {
        clienteId,
        direccionId: dto.direccionId ?? '',
        tipoEntrega: dto.tipoEntrega,
        puntosUsados: String(puntosUsados),
        contactoTelefono: contacto?.telefono ?? '',
        contactoEmail: contacto?.email ?? '',
      },
    });

    if (!paymentIntent.client_secret) {
      throw new BadRequestException('Stripe no devolvió un client_secret');
    }

    return { clientSecret: paymentIntent.client_secret, totales };
  }

  // --- Compra como invitado (sin cuenta) ---
  // No exige teléfono ni sesión. Con teléfono libre (o de un cliente "solo teléfono") la compra se
  // liga a ese cliente y acumula sus puntos. Sin teléfono, o con el de una cuenta registrada, se
  // usa un cliente técnico propio de la compra: así no se toca el carrito, direcciones ni puntos de
  // esa cuenta. Sin puntos ni tarjetas guardadas (no hay identidad verificada).
  async iniciarCheckoutInvitado(dto: InvitadoCheckoutDto): Promise<IniciarCheckoutResult> {
    if (dto.tipoEntrega === 'envio_a_domicilio' && !dto.direccion) {
      throw new BadRequestException('Falta la dirección de envío');
    }

    let cliente = dto.telefono
      ? await this.clienteRepository.findOne({ where: { telefono: dto.telefono } })
      : null;
    const tieneCuenta = !!cliente && (cliente.cuentaActiva || !!cliente.passwordHash);
    if (tieneCuenta) cliente = null;

    if (!cliente) {
      const telefonoLibre = dto.telefono && !tieneCuenta ? dto.telefono : null;
      cliente = await this.clienteRepository.save(
        this.clienteRepository.create({
          // Los clientes técnicos llevan un identificador que no es un teléfono (columna única).
          telefono: telefonoLibre ?? `INV-${randomBytes(6).toString('hex')}`,
          nombre: null,
          email: null,
          passwordHash: null,
          cuentaActiva: false,
          puntosSaldo: 0,
        }),
      );
    }
    if (dto.email && !cliente.email && /^[0-9]{10}$/.test(cliente.telefono)) {
      const usado = await this.clienteRepository.findOne({ where: { email: dto.email } });
      if (!usado) await this.clienteRepository.update(cliente.id, { email: dto.email });
    }

    await this.cargarCarritoInvitado(cliente.id, dto.items);
    const direccionId =
      dto.tipoEntrega === 'envio_a_domicilio'
        ? (await this.direcciones.crearDireccion(cliente.id, dto.direccion!)).id
        : undefined;

    return this.iniciarCheckout(
      cliente.id,
      { tipoEntrega: dto.tipoEntrega, direccionId },
      { telefono: dto.telefono, email: dto.email },
    );
  }

  // Sin JWT: se verifica directo con Stripe que el pago exista y esté cobrado (idempotente).
  async confirmarPagoInvitado(paymentIntentId: string): Promise<{ pedidoId: string | null }> {
    const paymentIntent = await this.stripe.api.paymentIntents.retrieve(paymentIntentId);
    if (!paymentIntent.metadata.clienteId) {
      throw new BadRequestException('El pago no corresponde a un pedido');
    }
    if (paymentIntent.status !== 'succeeded') {
      throw new BadRequestException('El pago aún no está confirmado');
    }
    return { pedidoId: await this.procesarPago(paymentIntent) };
  }

  // Reemplaza el carrito del cliente "solo teléfono" por el que armó el invitado en su navegador.
  private async cargarCarritoInvitado(clienteId: string, items: ItemInvitadoDto[]): Promise<void> {
    const cantidades = new Map<string, number>();
    for (const item of items) {
      cantidades.set(item.libroId, (cantidades.get(item.libroId) ?? 0) + item.cantidad);
    }
    const libros = await this.dataSource
      .getRepository(Libro)
      .find({ where: { id: In([...cantidades.keys()]), activo: true } });
    if (libros.length !== cantidades.size) {
      throw new BadRequestException('Algún libro del carrito ya no está disponible');
    }

    await this.dataSource.transaction(async (manager) => {
      let carrito = await manager.findOne(Carrito, { where: { clienteId } });
      carrito ??= await manager.save(manager.create(Carrito, { clienteId }));
      await manager.delete(ItemCarrito, { carritoId: carrito.id });
      for (const [libroId, cantidad] of cantidades) {
        await manager.save(
          manager.create(ItemCarrito, { carritoId: carrito.id, libroId, cantidad }),
        );
      }
    });
  }

  // Valida el carrito (existencia, vacío, stock) con mensajes claros y delega el cálculo a SQL.
  private async calcularTotales(
    clienteId: string,
    tipoEntrega: 'recoger_en_tienda' | 'envio_a_domicilio',
    puntosUsados: number,
  ): Promise<TotalesCheckout> {
    const carrito = await this.carritoRepository.findOne({ where: { clienteId } });
    if (!carrito) {
      throw new BadRequestException('No tienes un carrito activo');
    }

    const items = await this.itemCarritoRepository.find({
      where: { carritoId: carrito.id },
      relations: ['libro'],
    });

    if (items.length === 0) {
      throw new BadRequestException('El carrito está vacío');
    }

    for (const item of items) {
      if (item.cantidad > item.libro.stockActual) {
        throw new BadRequestException(`Stock insuficiente para "${item.libro.titulo}"`);
      }
    }

    // El cálculo vive en SQL (calcular_totales_pedido), la misma función que usa
    // confirmar_pedido_linea(): la vista previa y el pedido final no pueden divergir.
    const [fila] = await this.dataSource.query(
      'SELECT * FROM calcular_totales_pedido($1, $2, $3)',
      [clienteId, tipoEntrega, puntosUsados],
    );
    const totales: TotalesCheckout = {
      subtotal: Number(fila.subtotal),
      descuentoPuntos: Number(fila.descuento_puntos),
      costoEnvio: Number(fila.costo_envio),
      total: Number(fila.total),
      puntosGanados: Number(fila.puntos_ganados),
    };
    if (totales.descuentoPuntos > totales.subtotal) {
      throw new BadRequestException('Estás usando más puntos de los necesarios para este pedido');
    }
    return totales;
  }

  async manejarWebhook(rawBody: Buffer, firma: string): Promise<void> {
    const evento = this.stripe.construirEvento(rawBody, firma);

    // El pedido solo se crea al cobrar, así que un pago fallido no deja nada que revertir: se
    // registra para soporte (el cliente ya vio el error en el checkout y puede reintentar).
    if (evento.type === 'payment_intent.payment_failed') {
      const pago = evento.data.object as Stripe.PaymentIntent;
      this.logger.warn(
        `Pago fallido ${pago.id} (cliente ${pago.metadata?.clienteId ?? 'n/d'}): ${pago.last_payment_error?.message ?? 'sin detalle'}`,
      );
      return;
    }
    if (evento.type !== 'payment_intent.succeeded') {
      return;
    }

    await this.procesarPago(evento.data.object as Stripe.PaymentIntent);
  }

  // Alternativa al webhook (que requiere stripe listen / URL pública): el
  // frontend avisa al terminar el pago y se verifica directo con Stripe.
  async confirmarPago(
    clienteId: string,
    paymentIntentId: string,
  ): Promise<{ pedidoId: string | null }> {
    const paymentIntent = await this.stripe.api.paymentIntents.retrieve(paymentIntentId);
    if (paymentIntent.metadata.clienteId !== clienteId) {
      throw new BadRequestException('El pago no corresponde a este cliente');
    }
    if (paymentIntent.status !== 'succeeded') {
      throw new BadRequestException('El pago aún no está confirmado');
    }
    return { pedidoId: await this.procesarPago(paymentIntent) };
  }

  // Idempotente: webhook y confirmarPago pueden llegar ambos para el mismo pago.
  private async procesarPago(paymentIntent: Stripe.PaymentIntent): Promise<string | null> {
    const { clienteId, direccionId, tipoEntrega, puntosUsados, contactoTelefono, contactoEmail } =
      paymentIntent.metadata;

    const buscar = () =>
      this.pedidoRepository.findOne({ where: { stripePaymentIntentId: paymentIntent.id } });

    const yaProcesado = await buscar();
    if (yaProcesado) {
      return yaProcesado.id;
    }

    let pedidoId: string;
    try {
      const resultado = await this.dataSource.query(
        'SELECT confirmar_pedido_linea($1, $2, $3, $4) AS id',
        [clienteId, direccionId || null, tipoEntrega, Number(puntosUsados)],
      );
      pedidoId = resultado[0].id;
    } catch (error) {
      // Carrera con el otro camino: el carrito ya se consumió, el pedido existe.
      const existente = await buscar();
      if (existente) return existente.id;
      throw error;
    }

    await this.pedidoRepository.update(pedidoId, {
      stripePaymentIntentId: paymentIntent.id,
      estadoPago: 'pagado',
      contactoTelefono: contactoTelefono || null,
      contactoEmail: contactoEmail || null,
      updatedAt: new Date(),
    });
    return pedidoId;
  }
}
