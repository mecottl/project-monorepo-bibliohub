import { StripeService } from '@infra/stripe/stripe.service';
import { ConfiguracionService } from '@modules/configuracion/services/configuracion.service';
import { CONFIG } from '@modules/configuracion/config-claves';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Cliente } from '@modules/clientes/entities/cliente.entity';
import { ClientesService } from '@modules/clientes/services/clientes.service';
import { VentasService } from '@modules/ventas/services/ventas.service';
import { PuntosService } from '@modules/puntos/services/puntos.service';
import { DevolucionesService } from '@modules/devoluciones/services/devoluciones.service';
import { Sesion } from '@modules/auth/entities/sesion.entity';
import { cerrarOtrasSesiones } from '@common/sesiones';
import { Venta } from '@modules/ventas/entities/venta.entity';
import { asignarDefinidos } from '@common/asignar-definidos';
import { CambiarPasswordClienteDto, UpdatePerfilDto } from '../dto/cuenta.dto';
import { portadaUrl } from '@infra/storage/portada-url';

export interface Perfil {
  id: string;
  nombre: string | null;
  telefono: string;
  email: string | null;
  puntosSaldo: number;
  fechaRegistro: Date;
}

// Stripe lista las tarjetas de la más nueva a la más antigua; sin una marcada, la predeterminada es la más antigua.
export function elegirPredeterminada(
  metodos: { id: string; created: number }[],
  marcada: string | null,
): string | null {
  if (marcada && metodos.some((m) => m.id === marcada)) return marcada;
  const masAntigua = [...metodos].sort((a, b) => a.created - b.created)[0];
  return masAntigua?.id ?? null;
}

export interface TarjetaGuardada {
  id: string;
  marca: string;
  ultimos4: string;
  expMes: number;
  expAnio: number;
  predeterminada: boolean;
}

@Injectable()
export class CuentaService {
  constructor(
    @InjectRepository(Cliente) private readonly clienteRepo: Repository<Cliente>,
    private readonly configuracion: ConfiguracionService,
    private readonly stripe: StripeService,
    private readonly clientes: ClientesService,
    private readonly ventas: VentasService,
    private readonly devoluciones: DevolucionesService,
    private readonly puntosService: PuntosService,
    @InjectRepository(Sesion) private readonly sesionRepo: Repository<Sesion>,
  ) {}

  // --- Compras en tienda (ventas POS ligadas al cliente) ---

  async listarComprasTienda(clienteId: string, baseUrl: string) {
    const ventas = await this.ventas.listarPorCliente(clienteId);
    return ventas.map((venta) => this.mapVenta(venta, baseUrl));
  }

  async obtenerCompraTienda(clienteId: string, id: string, baseUrl: string) {
    const venta = await this.ventas.obtenerDeCliente(clienteId, id);
    return {
      ...this.mapVenta(venta, baseUrl),
      devoluciones: await this.devoluciones.deOrigen('venta', id),
    };
  }

  // Misma forma que un pedido en línea para que el frontend liste ambos juntos.
  private mapVenta(venta: Venta, baseUrl: string) {
    return {
      id: venta.id,
      origen: 'tienda' as const,
      fecha: venta.fecha,
      estado: venta.estado === 'cancelada' ? 'cancelado' : 'entregado',
      tipoEntrega: 'recoger_en_tienda' as const,
      subtotal: Number(venta.subtotal),
      descuentoPuntos: Number(venta.descuentoPuntos),
      costoEnvio: 0,
      total: Number(venta.total),
      puntosGanados: venta.puntosGanados,
      estadoPago: 'pagado' as const,
      medioPago: venta.medioPago,
      direccion: null,
      detalles: (venta.detalles ?? []).map((detalle) => ({
        id: detalle.id,
        libroId: detalle.libroId,
        cantidad: detalle.cantidad,
        precioUnitario: Number(detalle.precioUnitario),
        subtotalLinea: Number(detalle.subtotalLinea),
        libro: {
          id: detalle.libro.id,
          titulo: detalle.libro.titulo,
          imagenUrl: detalle.libro.imagenKey
            ? portadaUrl(detalle.libro.imagenKey, baseUrl)
            : null,
        },
      })),
    };
  }

  // --- Perfil ---

  async obtenerPerfil(clienteId: string): Promise<Perfil> {
    return this.mapPerfil(await this.buscar(clienteId));
  }

  async actualizarPerfil(clienteId: string, dto: UpdatePerfilDto): Promise<Perfil> {
    const cliente = await this.buscar(clienteId);

    if (dto.email && dto.email !== cliente.email) {
      const enUso = await this.clienteRepo.findOne({ where: { email: dto.email } });
      if (enUso) {
        throw new ConflictException('Ese correo ya está registrado en otra cuenta');
      }
    }

    asignarDefinidos(cliente, dto);
    return this.mapPerfil(await this.clienteRepo.save(cliente));
  }

  async cambiarPassword(
    clienteId: string,
    dto: CambiarPasswordClienteDto,
    hashSesionActual?: string,
  ): Promise<{ message: string }> {
    const cliente = await this.buscar(clienteId);

    if (
      !cliente.passwordHash ||
      !(await bcrypt.compare(dto.passwordActual, cliente.passwordHash))
    ) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }

    await this.clienteRepo.update(clienteId, {
      passwordHash: await bcrypt.hash(dto.passwordNueva, 10),
    });
    await cerrarOtrasSesiones(this.sesionRepo, { clienteId }, hashSesionActual);
    return { message: 'Contraseña actualizada.' };
  }

  // --- Puntos ---

  // El saldo es un caché; la fuente de verdad es transaccion_puntos (ver
  // AGENTS.md raíz). Se devuelven ambos para mostrar saldo + historial.
  async obtenerPuntos(clienteId: string) {
    const cliente = await this.buscar(clienteId);
    const movimientos = await this.clientes.movimientosPuntos(clienteId);
    const tasaAcumulacion = await this.configuracion.valorNumerico(CONFIG.tasaPuntosAcumulacion, 0);
    const tasaCanje = await this.configuracion.valorNumerico(CONFIG.tasaPuntosCanje, 0);

    return {
      saldo: cliente.puntosSaldo,
      ...(await this.puntosService.info(clienteId)),
      pesosPorPunto: tasaAcumulacion,
      pesosPorPuntoCanjeado: tasaCanje,
      movimientos: movimientos.map((m) => ({
        id: m.id,
        tipo: m.tipo,
        puntos: m.puntos,
        canal: m.canal,
        concepto: m.concepto ?? null,
        fecha: m.fecha,
      })),
    };
  }

  // --- Tarjetas guardadas (Stripe) ---

  async iniciarGuardadoTarjeta(clienteId: string): Promise<{ clientSecret: string }> {
    const customerId = await this.obtenerOCrearCustomer(clienteId);
    const setupIntent = await this.stripe.api.setupIntents.create({
      customer: customerId,
      payment_method_types: ['card'],
    });
    if (!setupIntent.client_secret) {
      throw new BadRequestException('Stripe no devolvió un client_secret');
    }
    return { clientSecret: setupIntent.client_secret };
  }

  // La predeterminada es la que el Customer de Stripe tiene en invoice_settings; si no hay ninguna marcada,
  // se considera la primera guardada (la más antigua: agregar una tarjeta no cambia la predeterminada).
  async listarTarjetas(clienteId: string): Promise<TarjetaGuardada[]> {
    const { stripeCustomerId } = await this.buscar(clienteId);
    if (!stripeCustomerId) return [];

    const [metodos, customer] = await Promise.all([
      this.stripe.api.paymentMethods.list({ customer: stripeCustomerId, type: 'card' }),
      this.stripe.api.customers.retrieve(stripeCustomerId),
    ]);
    const marcada =
      !customer.deleted && typeof customer.invoice_settings?.default_payment_method === 'string'
        ? customer.invoice_settings.default_payment_method
        : null;
    const predeterminadaId = elegirPredeterminada(metodos.data, marcada);

    return metodos.data.map((metodo) => ({
      id: metodo.id,
      marca: metodo.card?.brand ?? 'card',
      ultimos4: metodo.card?.last4 ?? '••••',
      expMes: metodo.card?.exp_month ?? 0,
      expAnio: metodo.card?.exp_year ?? 0,
      predeterminada: metodo.id === predeterminadaId,
    }));
  }

  async establecerPredeterminada(
    clienteId: string,
    metodoId: string,
  ): Promise<{ message: string }> {
    const { stripeCustomerId } = await this.buscar(clienteId);
    const metodo = await this.stripe.api.paymentMethods.retrieve(metodoId);
    if (!stripeCustomerId || metodo.customer !== stripeCustomerId) {
      throw new NotFoundException('Tarjeta no encontrada');
    }
    await this.stripe.api.customers.update(stripeCustomerId, {
      invoice_settings: { default_payment_method: metodoId },
    });
    return { message: 'Tarjeta predeterminada actualizada.' };
  }

  async eliminarTarjeta(clienteId: string, metodoId: string): Promise<{ message: string }> {
    const { stripeCustomerId } = await this.buscar(clienteId);
    const metodo = await this.stripe.api.paymentMethods.retrieve(metodoId);

    // Solo se puede quitar una tarjeta que cuelgue del Customer de este cliente.
    if (!stripeCustomerId || metodo.customer !== stripeCustomerId) {
      throw new NotFoundException('Tarjeta no encontrada');
    }

    await this.stripe.api.paymentMethods.detach(metodoId);
    return { message: 'Tarjeta eliminada.' };
  }

  // Customer de Stripe del cliente (se crea la primera vez); lo usan las tarjetas guardadas y el checkout.
  async obtenerOCrearCustomer(clienteId: string): Promise<string> {
    const cliente = await this.buscar(clienteId);
    if (cliente.stripeCustomerId) return cliente.stripeCustomerId;

    const customer = await this.stripe.api.customers.create({
      name: cliente.nombre ?? undefined,
      email: cliente.email ?? undefined,
      phone: cliente.telefono,
      metadata: { clienteId },
    });
    await this.clienteRepo.update(clienteId, { stripeCustomerId: customer.id });
    return customer.id;
  }

  private async buscar(clienteId: string): Promise<Cliente> {
    const cliente = await this.clienteRepo.findOne({ where: { id: clienteId } });
    if (!cliente) {
      throw new NotFoundException('Cliente no encontrado');
    }
    return cliente;
  }

  private mapPerfil(cliente: Cliente): Perfil {
    return {
      id: cliente.id,
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      email: cliente.email,
      puntosSaldo: cliente.puntosSaldo,
      fechaRegistro: cliente.fechaRegistro,
    };
  }
}
