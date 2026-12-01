import { Injectable } from '@nestjs/common';
import { QueryHistorialVentasDto } from '../dto/query-historial-ventas.dto';
import { DataSource } from 'typeorm';
import {
  RendimientoEmpleado,
  LibroMasVendido,
  VentasPorDia,
  HistorialVentas,
  ResumenVentasPeriodo,
  LibroRotacion,
  ClienteActivo,
  ReporteDevoluciones,
  FilaDevolucion,
} from '../interfaces/reportes.interface';

const DIAS_DEFAULT = 30;
const DIAS_ROTACION = 90;

@Injectable()
export class ReportesService {
  constructor(private readonly dataSource: DataSource) {}

  // rendimiento_empleados y libros_mas_vendidos ya existen como vistas en
  // db/bibliohub_estructura.sql — se exponen tal cual, sin reimplementar el
  // agregado en TypeORM (mismo criterio que AGENTS.md backend pide para las
  // funciones SQL de negocio).
  async rendimientoEmpleados(): Promise<RendimientoEmpleado[]> {
    return this.dataSource.query(`
      SELECT
        id,
        nombre,
        rol,
        total_ventas AS "totalVentas",
        monto_total AS "montoTotal",
        primera_venta AS "primeraVenta",
        ultima_venta AS "ultimaVenta"
      FROM rendimiento_empleados
    `);
  }

  async librosMasVendidos(): Promise<LibroMasVendido[]> {
    return this.dataSource.query(`
      SELECT
        id,
        isbn,
        titulo,
        unidades_vendidas AS "unidadesVendidas",
        ingresos_generados AS "ingresosGenerados",
        aparece_en_ventas AS "apareceEnVentas"
      FROM libros_mas_vendidos
    `);
  }

  async ventasPorPeriodo(fechaDesde?: string, fechaHasta?: string): Promise<VentasPorDia[]> {
    const desde = fechaDesde ?? this.haceDias(DIAS_DEFAULT);
    const hasta = fechaHasta ?? this.hoy();

    return this.dataSource.query(
      `
      SELECT
        to_char(date_trunc('day', fecha), 'YYYY-MM-DD') AS fecha,
        COUNT(*)::int AS "totalVentas",
        COALESCE(SUM(total), 0) AS "montoTotal"
      FROM venta
      WHERE estado = 'completada'
        AND fecha >= $1::date
        AND fecha < ($2::date + interval '1 day')
      GROUP BY 1
      ORDER BY 1
      `,
      [desde, hasta],
    );
  }

  // Historial unificado: ventas de tienda (`venta`) + pedidos en línea ya pagados (`pedido_linea`).
  // Todos los valores del cliente van como parámetros; orden y dirección salen de listas blancas.
  async historialVentas(query: QueryHistorialVentasDto): Promise<HistorialVentas> {
    const { desde, hasta, canal, estado, busqueda, page = 1, limit = 15 } = query;
    const orden = query.orden === 'total' ? 'total' : 'fecha';
    const direccion = query.direccion === 'ASC' ? 'ASC' : 'DESC';

    const base = `
      WITH h AS (
        SELECT v.id, 'tienda'::text AS canal, v.fecha, v.subtotal, v.descuento_puntos AS descuento, v.total,
               v.puntos_usados, v.puntos_ganados, v.estado, v.medio_pago::text AS medio_pago,
               c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, e.nombre AS empleado,
               (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_venta d WHERE d.venta_id = v.id)::int AS unidades,
               CASE v.estado WHEN 'cancelada' THEN 'cancelada' ELSE 'completada' END AS estado_grupo
          FROM venta v
          LEFT JOIN cliente c ON c.id = v.cliente_id
          LEFT JOIN empleado e ON e.id = v.empleado_id
        UNION ALL
        SELECT p.id, 'en_linea'::text, p.fecha, p.subtotal, p.descuento_puntos, p.total,
               p.puntos_usados, p.puntos_ganados, p.estado, 'tarjeta'::text,
               c.nombre, c.telefono, NULL::varchar,
               (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_pedido_linea d WHERE d.pedido_linea_id = p.id)::int,
               CASE p.estado WHEN 'cancelado' THEN 'cancelada' WHEN 'entregado' THEN 'completada' ELSE 'en_proceso' END
          FROM pedido_linea p
          JOIN cliente c ON c.id = p.cliente_id
         WHERE p.estado_pago IN ('pagado', 'reembolsado')
      )`;

    const condiciones: string[] = [];
    const params: unknown[] = [];
    const agregar = (sql: string, valor: unknown) => {
      params.push(valor);
      condiciones.push(sql.replace('?', `$${params.length}`));
    };

    if (desde) agregar('fecha >= ?::date', desde);
    if (hasta) agregar("fecha < (?::date + interval '1 day')", hasta);
    if (canal) agregar('canal = ?', canal);
    if (estado) agregar('estado_grupo = ?', estado);
    if (busqueda?.trim()) {
      params.push(`%${busqueda.trim()}%`);
      const n = `$${params.length}`;
      condiciones.push(
        `(cliente_nombre ILIKE ${n} OR cliente_telefono ILIKE ${n} OR id::text ILIKE ${n})`,
      );
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [resumenFila] = await this.dataSource.query(
      `${base}
       SELECT COUNT(*) FILTER (WHERE estado_grupo <> 'cancelada')::int AS ventas,
              COALESCE(SUM(total) FILTER (WHERE estado_grupo <> 'cancelada'), 0) AS monto,
              COUNT(*) FILTER (WHERE estado_grupo = 'cancelada')::int AS canceladas,
              COUNT(*)::int AS filas
         FROM h ${where}`,
      params,
    );

    const filas = await this.dataSource.query(
      `${base}
       SELECT id, canal, fecha, cliente_nombre AS "clienteNombre", cliente_telefono AS "clienteTelefono", empleado,
              medio_pago AS "medioPago", unidades, subtotal, descuento, total, puntos_ganados AS "puntosGanados",
              puntos_usados AS "puntosUsados", estado, estado_grupo AS "estadoGrupo"
         FROM h ${where}
        ORDER BY ${orden} ${direccion}, id
        LIMIT ${Number(limit)} OFFSET ${(Number(page) - 1) * Number(limit)}`,
      params,
    );

    const total = resumenFila.filas as number;
    const ventas = resumenFila.ventas as number;
    const monto = Number(resumenFila.monto);
    return {
      data: filas.map((f: Record<string, unknown>) => ({
        ...f,
        subtotal: Number(f['subtotal']),
        descuento: Number(f['descuento']),
        total: Number(f['total']),
      })),
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.max(1, Math.ceil(total / Number(limit))),
      resumen: {
        ventas,
        monto,
        canceladas: resumenFila.canceladas as number,
        ticketPromedio: ventas ? monto / ventas : 0,
      },
    };
  }

  // Resumen del período con los mismos datos que `ventasPorPeriodo` (ventas de tienda completadas).
  async resumenVentas(fechaDesde?: string, fechaHasta?: string): Promise<ResumenVentasPeriodo> {
    const desde = fechaDesde ?? this.haceDias(DIAS_DEFAULT);
    const hasta = fechaHasta ?? this.hoy();
    const rango = `v.estado = 'completada' AND v.fecha >= $1::date AND v.fecha < ($2::date + interval '1 day')`;

    const [r] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS ventas, COALESCE(SUM(v.total), 0) AS monto FROM venta v WHERE ${rango}`,
      [desde, hasta],
    );
    const top = await this.dataSource.query(
      `SELECT l.titulo, SUM(d.cantidad)::int AS unidades, SUM(d.subtotal_linea) AS ingresos
         FROM detalle_venta d
         JOIN venta v ON v.id = d.venta_id
         JOIN libro l ON l.id = d.libro_id
        WHERE ${rango}
        GROUP BY l.id, l.titulo
        ORDER BY unidades DESC, ingresos DESC
        LIMIT 5`,
      [desde, hasta],
    );
    const monto = Number(r.monto);
    return {
      ventas: r.ventas,
      monto,
      promedio: r.ventas ? monto / r.ventas : 0,
      masVendidos: top.map((t: Record<string, unknown>) => ({
        titulo: t['titulo'] as string,
        unidades: t['unidades'] as number,
        ingresos: Number(t['ingresos']),
      })),
    };
  }

  // Rotación: unidades vendidas en el período (tienda completadas + pedidos en línea pagados no
  // cancelados), de menor a mayor. Existencia baja = stock_actual <= stock_minimo.
  async rotacionInventario(
    fechaDesde?: string,
    fechaHasta?: string,
    categoriaId?: string,
  ): Promise<LibroRotacion[]> {
    const desde = fechaDesde ?? this.haceDias(DIAS_ROTACION);
    const hasta = fechaHasta ?? this.hoy();
    const params: unknown[] = [desde, hasta];
    let filtroCategoria = '';
    if (categoriaId) {
      params.push(categoriaId);
      filtroCategoria = `AND l.categoria_id = $3`;
    }
    const filas = await this.dataSource.query(
      `WITH vendidas AS (
         SELECT d.libro_id, SUM(d.cantidad) AS unidades
           FROM detalle_venta d JOIN venta v ON v.id = d.venta_id
          WHERE v.estado = 'completada' AND v.fecha >= $1::date AND v.fecha < ($2::date + interval '1 day')
          GROUP BY d.libro_id
         UNION ALL
         SELECT d.libro_id, SUM(d.cantidad)
           FROM detalle_pedido_linea d JOIN pedido_linea p ON p.id = d.pedido_linea_id
          WHERE p.estado <> 'cancelado' AND p.estado_pago = 'pagado'
            AND p.fecha >= $1::date AND p.fecha < ($2::date + interval '1 day')
          GROUP BY d.libro_id
       )
       SELECT l.id, l.isbn, l.titulo, c.nombre AS categoria,
              l.stock_actual AS existencia, l.stock_minimo AS "stockMinimo",
              (l.stock_actual <= l.stock_minimo) AS "existenciaBaja",
              COALESCE(SUM(v.unidades), 0)::int AS "unidadesVendidas",
              (l.stock_actual * l.precio_costo) AS "valorInventario"
         FROM libro l
         LEFT JOIN categoria c ON c.id = l.categoria_id
         LEFT JOIN vendidas v ON v.libro_id = l.id
        WHERE l.activo = true ${filtroCategoria}
        GROUP BY l.id, c.nombre
        ORDER BY "unidadesVendidas" ASC, l.stock_actual DESC, l.titulo`,
      params,
    );
    return filas.map((f: Record<string, unknown>) => ({
      ...f,
      valorInventario: Number(f['valorInventario']),
    }));
  }

  // Devoluciones parciales del período (ventas en tienda y pedidos en línea).
  async devoluciones(fechaDesde?: string, fechaHasta?: string): Promise<ReporteDevoluciones> {
    const desde = fechaDesde ?? this.haceDias(DIAS_DEFAULT);
    const hasta = fechaHasta ?? this.hoy();
    const filas = await this.dataSource.query(
      `SELECT d.id, d.fecha, d.monto, d.medio_reembolso AS "medioReembolso",
              d.puntos_revertidos AS "puntosRevertidos", d.motivo, e.nombre AS empleado,
              CASE WHEN d.venta_id IS NOT NULL THEN 'tienda' ELSE 'en_linea' END AS canal,
              upper(left(COALESCE(d.venta_id, d.pedido_linea_id)::text, 8)) AS folio,
              (SELECT COALESCE(SUM(cantidad), 0) FROM detalle_devolucion WHERE devolucion_id = d.id)::int AS unidades
         FROM devolucion d JOIN empleado e ON e.id = d.empleado_id
        WHERE d.fecha >= $1::date AND d.fecha < ($2::date + interval '1 day')
        ORDER BY d.fecha DESC`,
      [desde, hasta],
    );
    const data: FilaDevolucion[] = filas.map((f: Record<string, unknown>) => ({
      ...(f as unknown as FilaDevolucion),
      fecha: (f['fecha'] as Date).toISOString(),
      monto: Number(f['monto']),
    }));
    return {
      cantidad: data.length,
      unidades: data.reduce((s, f) => s + f.unidades, 0),
      monto: data.reduce((s, f) => s + f.monto, 0),
      filas: data,
    };
  }

  // Programa de lealtad: saldo recalculado desde transaccion_puntos (fuente de verdad), no del caché.
  async clientesActivos(limite = 10): Promise<ClienteActivo[]> {
    const filas = await this.dataSource.query(
      `WITH saldo AS (
         SELECT cliente_id,
                SUM(CASE tipo WHEN 'ganado' THEN puntos ELSE -puntos END)::int AS puntos
           FROM transaccion_puntos GROUP BY cliente_id
       ),
       compras AS (
         SELECT cliente_id, id, fecha FROM venta WHERE estado = 'completada' AND cliente_id IS NOT NULL
         UNION ALL
         SELECT cliente_id, id, fecha FROM pedido_linea WHERE estado <> 'cancelado' AND estado_pago = 'pagado'
       )
       SELECT c.id, c.nombre, c.telefono, s.puntos,
              COUNT(k.id)::int AS compras, MAX(k.fecha) AS "ultimaCompra"
         FROM cliente c
         JOIN saldo s ON s.cliente_id = c.id
         LEFT JOIN compras k ON k.cliente_id = c.id
        GROUP BY c.id, s.puntos
        ORDER BY s.puntos DESC, compras DESC
        LIMIT $1`,
      [limite],
    );
    return filas;
  }

  private hoy(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private haceDias(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - dias);
    return fecha.toISOString().slice(0, 10);
  }
}
