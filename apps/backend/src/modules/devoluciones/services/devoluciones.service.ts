import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import { ConfiguracionService } from '@modules/configuracion/services/configuracion.service';
import { CONFIG } from '@modules/configuracion/config-claves';
import { StripeService } from '@infra/stripe/stripe.service';
import { PAGO_PRESENCIAL } from '@infra/pago-presencial/pago-presencial.interface';
import type { PagoPresencial } from '@infra/pago-presencial/pago-presencial.interface';
import { CrearDevolucionDto } from '../dto/devolucion.dto';
import { LineaCompra, calcularDevolucion, reembolsoUnitario } from '../utils/calcular-devolucion';

export type OrigenDevolucion = 'venta' | 'pedido';

interface Origen {
  tipo: OrigenDevolucion;
  id: string;
  folio: string;
  clienteId: string | null;
  fecha: Date;
  subtotal: number;
  descuentoPuntos: number;
  puntosGanados: number;
  medioReembolso: 'efectivo' | 'tarjeta';
  /** Referencia del cobro (PaymentIntent) para reembolsar por Stripe. */
  referenciaPago: string | null;
  devolvible: boolean;
  motivoNoDevolvible: string | null;
}

export interface DevolucionRegistrada {
  id: string;
  fecha: string;
  monto: number;
  medioReembolso: 'efectivo' | 'tarjeta';
  puntosRevertidos: number;
  motivo: string | null;
  empleadoNombre: string;
  items: { libroId: string; titulo: string; cantidad: number; monto: number }[];
}

export interface DisponibleDevolucion {
  origen: OrigenDevolucion;
  folio: string;
  medioReembolso: 'efectivo' | 'tarjeta';
  ventanaDias: number;
  puedeDevolver: boolean;
  razon: string | null;
  lineas: {
    libroId: string;
    titulo: string;
    cantidad: number;
    devuelta: number;
    disponible: number;
    reembolsoUnitario: number;
  }[];
  devoluciones: DevolucionRegistrada[];
}

const DIA_MS = 86_400_000;

@Injectable()
export class DevolucionesService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bitacora: BitacoraService,
    private readonly configuracion: ConfiguracionService,
    private readonly stripe: StripeService,
    @Inject(PAGO_PRESENCIAL) private readonly pagoPresencial: PagoPresencial,
  ) {}

  // Lo que se puede devolver de una compra y las devoluciones ya registradas.
  async disponible(
    tipo: OrigenDevolucion,
    id: string,
    usuario: AuthenticatedUser,
  ): Promise<DisponibleDevolucion> {
    this.validarRol(tipo, usuario);
    const manager = this.dataSource.manager;
    const origen = await this.cargarOrigen(manager, tipo, id, false);
    const ventanaDias = await this.configuracion.valorNumerico(CONFIG.diasDevolucion, 15);
    const lineas = await this.cargarLineas(manager, origen);
    const razon = this.razonNoDevolvible(origen, ventanaDias);
    const puedeDevolver = razon === null && lineas.some((l) => l.cantidad - l.devuelta > 0);
    return {
      origen: tipo,
      folio: origen.folio,
      medioReembolso: origen.medioReembolso,
      ventanaDias,
      puedeDevolver,
      razon: razon ?? (puedeDevolver ? null : 'Todos los libros ya se devolvieron.'),
      lineas: lineas.map((l) => ({
        libroId: l.libroId,
        titulo: l.titulo,
        cantidad: l.cantidad,
        devuelta: l.devuelta,
        disponible: l.cantidad - l.devuelta,
        reembolsoUnitario: reembolsoUnitario(
          l.precioUnitario,
          origen.subtotal,
          origen.descuentoPuntos,
        ),
      })),
      devoluciones: await this.listar(manager, origen),
    };
  }

  async crear(dto: CrearDevolucionDto, usuario: AuthenticatedUser): Promise<DevolucionRegistrada> {
    if (!!dto.ventaId === !!dto.pedidoId) {
      throw new BadRequestException('Indica la venta o el pedido del que se devuelve.');
    }
    const tipo: OrigenDevolucion = dto.ventaId ? 'venta' : 'pedido';
    const origenId = (dto.ventaId ?? dto.pedidoId)!;
    this.validarRol(tipo, usuario);
    const ventanaDias = await this.configuracion.valorNumerico(CONFIG.diasDevolucion, 15);
    const devolucionId = randomUUID();

    const resultado = await this.dataSource.transaction(async (manager) => {
      const origen = await this.cargarOrigen(manager, tipo, origenId, true);
      const razon = this.razonNoDevolvible(origen, ventanaDias);
      if (razon) throw new BadRequestException(razon);

      const lineas = await this.cargarLineas(manager, origen);
      const [previas] = await manager.query<{ monto: string; puntos: string }[]>(
        `SELECT COALESCE(SUM(monto), 0) AS monto, COALESCE(SUM(puntos_revertidos), 0) AS puntos
           FROM devolucion WHERE ${tipo === 'venta' ? 'venta_id' : 'pedido_linea_id'} = $1`,
        [origen.id],
      );
      let saldo: number | null = null;
      if (origen.clienteId) {
        const [c] = await manager.query<{ puntos_saldo: number }[]>(
          'SELECT puntos_saldo FROM cliente WHERE id = $1 FOR UPDATE',
          [origen.clienteId],
        );
        saldo = c?.puntos_saldo ?? 0;
      }

      const calculo = calcularDevolucion({
        lineas,
        items: dto.items,
        subtotal: origen.subtotal,
        descuentoPuntos: origen.descuentoPuntos,
        yaReembolsado: Number(previas.monto),
        puntosGanados: origen.puntosGanados,
        puntosYaRevertidos: Number(previas.puntos),
        saldoCliente: saldo,
      });

      // Reembolso en efectivo: sale de la caja del turno abierto de quien registra la devolución.
      let turnoId: string | null = null;
      if (origen.medioReembolso === 'efectivo') {
        const [turno] = await manager.query<{ id: string }[]>(
          'SELECT id FROM turno_caja WHERE empleado_id = $1 AND cerrado_en IS NULL',
          [usuario.id],
        );
        if (!turno) {
          throw new BadRequestException(
            'Abre tu turno de caja para registrar una devolución en efectivo.',
          );
        }
        turnoId = turno.id;
      }

      await manager.query(
        `INSERT INTO devolucion (id, venta_id, pedido_linea_id, empleado_id, monto, medio_reembolso, puntos_revertidos, motivo, turno_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          devolucionId,
          tipo === 'venta' ? origen.id : null,
          tipo === 'pedido' ? origen.id : null,
          usuario.id,
          calculo.monto,
          origen.medioReembolso,
          calculo.puntos,
          dto.motivo?.trim() || null,
          turnoId,
        ],
      );

      for (const l of calculo.lineas) {
        await manager.query(
          'INSERT INTO detalle_devolucion (devolucion_id, libro_id, cantidad, monto) VALUES ($1, $2, $3, $4)',
          [devolucionId, l.libroId, l.cantidad, l.monto],
        );
        // (TypeORM devuelve [filas, n] en un UPDATE ... RETURNING: se lee el stock por separado.)
        const [libro] = await manager.query<{ stock_actual: number }[]>(
          'SELECT stock_actual FROM libro WHERE id = $1 FOR UPDATE',
          [l.libroId],
        );
        await manager.query('UPDATE libro SET stock_actual = stock_actual + $2 WHERE id = $1', [
          l.libroId,
          l.cantidad,
        ]);
        const stockNuevo = libro.stock_actual + l.cantidad;
        await manager.query(
          `INSERT INTO movimiento_inventario (libro_id, empleado_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo)
           VALUES ($1, $2, 'entrada', $3, $4, $5, $6)`,
          [
            l.libroId,
            usuario.id,
            l.cantidad,
            libro.stock_actual,
            stockNuevo,
            `Devolución ${origen.folio}`,
          ],
        );
      }

      if (calculo.puntos > 0 && origen.clienteId) {
        await manager.query(
          `INSERT INTO transaccion_puntos (cliente_id, tipo, puntos, canal, venta_id, pedido_linea_id, concepto)
           VALUES ($1, 'canjeado', $2, $3, $4, $5, $6)`,
          [
            origen.clienteId,
            calculo.puntos,
            tipo === 'venta' ? 'pos' : 'online',
            tipo === 'venta' ? origen.id : null,
            tipo === 'pedido' ? origen.id : null,
            `Devolución ${origen.folio}`,
          ],
        );
      }

      // El reembolso en Stripe va al final: si falla, se deshace todo lo anterior.
      if (origen.medioReembolso === 'tarjeta') {
        if (!origen.referenciaPago) {
          throw new BadRequestException('La compra no tiene un cobro con tarjeta que reembolsar.');
        }
        const centavos = Math.round(calculo.monto * 100);
        if (tipo === 'venta') {
          await this.pagoPresencial.reembolsar(origen.referenciaPago, centavos);
        } else {
          await this.stripe.api.refunds.create(
            { payment_intent: origen.referenciaPago, amount: centavos },
            { idempotencyKey: `devolucion-${devolucionId}` },
          );
        }
      }
      return { origen, calculo };
    });

    await this.bitacora.registrar({
      accion: 'registrar_devolucion',
      entidad: tipo === 'venta' ? 'venta' : 'pedido_linea',
      entidadId: origenId,
      despues: {
        devolucionId,
        monto: resultado.calculo.monto,
        puntosRevertidos: resultado.calculo.puntos,
        unidades: resultado.calculo.lineas.reduce((s, l) => s + l.cantidad, 0),
      },
    });

    const origen = await this.cargarOrigen(this.dataSource.manager, tipo, origenId, false);
    const lista = await this.listar(this.dataSource.manager, origen);
    return lista.find((d) => d.id === devolucionId)!;
  }

  /** Devoluciones registradas de una compra (para el detalle de compra del cliente y el panel). */
  async deOrigen(
    tipo: OrigenDevolucion,
    id: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<DevolucionRegistrada[]> {
    const origen = await this.cargarOrigen(manager, tipo, id, false);
    return this.listar(manager, origen);
  }

  /** Cuántas devoluciones tiene una compra (para impedir cancelarla completa después). */
  async cuantas(tipo: OrigenDevolucion, id: string): Promise<number> {
    const [{ n }] = await this.dataSource.query<{ n: number }[]>(
      `SELECT COUNT(*)::int AS n FROM devolucion WHERE ${tipo === 'venta' ? 'venta_id' : 'pedido_linea_id'} = $1`,
      [id],
    );
    return n;
  }

  private validarRol(tipo: OrigenDevolucion, usuario: AuthenticatedUser): void {
    if (tipo === 'pedido' && usuario.rol !== 'admin') {
      throw new ForbiddenException(
        'Las devoluciones de pedidos en línea las registra un administrador.',
      );
    }
  }

  private razonNoDevolvible(origen: Origen, ventanaDias: number): string | null {
    if (!origen.devolvible) return origen.motivoNoDevolvible;
    if (Date.now() - origen.fecha.getTime() > ventanaDias * DIA_MS) {
      return `Ya pasó el plazo de devolución (${ventanaDias} días desde la compra).`;
    }
    return null;
  }

  private async cargarOrigen(
    manager: EntityManager,
    tipo: OrigenDevolucion,
    id: string,
    bloquear: boolean,
  ): Promise<Origen> {
    const candado = bloquear ? 'FOR UPDATE' : '';
    if (tipo === 'venta') {
      const [v] = await manager.query<
        {
          id: string;
          cliente_id: string | null;
          estado: string;
          fecha: Date;
          subtotal: string;
          descuento_puntos: string;
          puntos_ganados: number;
          medio_pago: 'efectivo' | 'tarjeta';
          referencia_pago: string | null;
        }[]
      >(`SELECT * FROM venta WHERE id = $1 ${candado}`, [id]);
      if (!v) throw new NotFoundException('Venta no encontrada.');
      const completada = v.estado === 'completada';
      return {
        tipo,
        id: v.id,
        folio: v.id.slice(0, 8).toUpperCase(),
        clienteId: v.cliente_id,
        fecha: v.fecha,
        subtotal: Number(v.subtotal),
        descuentoPuntos: Number(v.descuento_puntos),
        puntosGanados: v.puntos_ganados,
        medioReembolso: v.medio_pago,
        referenciaPago: v.referencia_pago,
        devolvible: completada,
        motivoNoDevolvible: completada ? null : 'La venta está cancelada.',
      };
    }
    const [p] = await manager.query<
      {
        id: string;
        cliente_id: string;
        estado: string;
        estado_pago: string;
        fecha: Date;
        subtotal: string;
        descuento_puntos: string;
        puntos_ganados: number;
        stripe_payment_intent_id: string | null;
      }[]
    >(`SELECT * FROM pedido_linea WHERE id = $1 ${candado}`, [id]);
    if (!p) throw new NotFoundException('Pedido no encontrado.');
    const motivo =
      p.estado !== 'entregado'
        ? 'Solo se pueden devolver pedidos ya entregados; antes de eso se cancela el pedido.'
        : p.estado_pago !== 'pagado'
          ? 'El pedido no está pagado.'
          : null;
    return {
      tipo,
      id: p.id,
      folio: p.id.slice(0, 8).toUpperCase(),
      clienteId: p.cliente_id,
      fecha: p.fecha,
      subtotal: Number(p.subtotal),
      descuentoPuntos: Number(p.descuento_puntos),
      puntosGanados: p.puntos_ganados,
      medioReembolso: 'tarjeta',
      referenciaPago: p.stripe_payment_intent_id,
      devolvible: motivo === null,
      motivoNoDevolvible: motivo,
    };
  }

  private async cargarLineas(
    manager: EntityManager,
    origen: Origen,
  ): Promise<(LineaCompra & { titulo: string })[]> {
    const detalle = origen.tipo === 'venta' ? 'detalle_venta' : 'detalle_pedido_linea';
    const fk = origen.tipo === 'venta' ? 'venta_id' : 'pedido_linea_id';
    const filas = await manager.query<
      { libro_id: string; titulo: string; cantidad: number; precio: string; devuelta: number }[]
    >(
      `SELECT d.libro_id, l.titulo, SUM(d.cantidad)::int AS cantidad,
              SUM(d.subtotal_linea) / SUM(d.cantidad) AS precio,
              COALESCE((SELECT SUM(dd.cantidad) FROM detalle_devolucion dd
                          JOIN devolucion dv ON dv.id = dd.devolucion_id
                         WHERE dv.${fk} = $1 AND dd.libro_id = d.libro_id), 0)::int AS devuelta
         FROM ${detalle} d JOIN libro l ON l.id = d.libro_id
        WHERE d.${fk} = $1
        GROUP BY d.libro_id, l.titulo`,
      [origen.id],
    );
    return filas.map((f) => ({
      libroId: f.libro_id,
      titulo: f.titulo,
      cantidad: f.cantidad,
      devuelta: f.devuelta,
      precioUnitario: Number(f.precio),
    }));
  }

  private async listar(manager: EntityManager, origen: Origen): Promise<DevolucionRegistrada[]> {
    const fk = origen.tipo === 'venta' ? 'venta_id' : 'pedido_linea_id';
    const devoluciones = await manager.query<
      {
        id: string;
        fecha: Date;
        monto: string;
        medio_reembolso: 'efectivo' | 'tarjeta';
        puntos_revertidos: number;
        motivo: string | null;
        empleado_nombre: string;
      }[]
    >(
      `SELECT d.id, d.fecha, d.monto, d.medio_reembolso, d.puntos_revertidos, d.motivo, e.nombre AS empleado_nombre
         FROM devolucion d JOIN empleado e ON e.id = d.empleado_id
        WHERE d.${fk} = $1 ORDER BY d.fecha DESC`,
      [origen.id],
    );
    if (!devoluciones.length) return [];
    const items = await manager.query<
      { devolucion_id: string; libro_id: string; titulo: string; cantidad: number; monto: string }[]
    >(
      `SELECT dd.devolucion_id, dd.libro_id, l.titulo, dd.cantidad, dd.monto
         FROM detalle_devolucion dd JOIN libro l ON l.id = dd.libro_id
        WHERE dd.devolucion_id = ANY($1::uuid[])`,
      [devoluciones.map((d) => d.id)],
    );
    return devoluciones.map((d) => ({
      id: d.id,
      fecha: d.fecha.toISOString(),
      monto: Number(d.monto),
      medioReembolso: d.medio_reembolso,
      puntosRevertidos: d.puntos_revertidos,
      motivo: d.motivo,
      empleadoNombre: d.empleado_nombre,
      items: items
        .filter((i) => i.devolucion_id === d.id)
        .map((i) => ({
          libroId: i.libro_id,
          titulo: i.titulo,
          cantidad: i.cantidad,
          monto: Number(i.monto),
        })),
    }));
  }
}
