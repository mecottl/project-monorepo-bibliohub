import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import type { AuthenticatedUser } from '@common/auth/jwt-payload.interface';
import { QueryTurnosDto } from '../dto/caja.dto';
import { PaginatedTurnos, ResumenTurno, TurnoCaja } from '../interfaces/caja.interface';

const redondear = (n: number) => Math.round(n * 100) / 100;

interface FilaTurno {
  id: string;
  empleado_id: string;
  empleado_nombre: string;
  abierto_en: Date;
  cerrado_en: Date | null;
  fondo_inicial: string;
  efectivo_contado: string | null;
  efectivo_esperado: string | null;
  diferencia: string | null;
  ventas_efectivo: string | null;
  ventas_tarjeta: string | null;
  devoluciones_efectivo: string | null;
  num_ventas: number | null;
  notas: string | null;
}

@Injectable()
export class CajaService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bitacora: BitacoraService,
  ) {}

  /** Turno abierto del empleado (con su resumen en vivo) o null. */
  async turnoActual(empleadoId: string): Promise<TurnoCaja | null> {
    const [fila] = await this.dataSource.query<FilaTurno[]>(
      `${SELECT_TURNO} WHERE t.empleado_id = $1 AND t.cerrado_en IS NULL`,
      [empleadoId],
    );
    return fila ? this.mapear(fila) : null;
  }

  async abrir(empleadoId: string, fondoInicial: number): Promise<TurnoCaja> {
    try {
      const [{ id }] = await this.dataSource.query<{ id: string }[]>(
        'INSERT INTO turno_caja (empleado_id, fondo_inicial) VALUES ($1, $2) RETURNING id',
        [empleadoId, fondoInicial],
      );
      await this.bitacora.registrar({
        accion: 'abrir_turno_caja',
        entidad: 'turno_caja',
        entidadId: id,
        despues: { fondoInicial },
      });
      return this.obtener(id, { id: empleadoId, rol: 'admin' } as AuthenticatedUser);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Ya tienes un turno abierto. Ciérralo antes de abrir otro.');
      }
      throw error;
    }
  }

  async cerrar(
    id: string,
    usuario: AuthenticatedUser,
    efectivoContado: number,
    notas?: string,
  ): Promise<TurnoCaja> {
    await this.dataSource.transaction(async (manager) => {
      const [turno] = await manager.query<{ empleado_id: string; cerrado_en: Date | null }[]>(
        'SELECT empleado_id, cerrado_en FROM turno_caja WHERE id = $1 FOR UPDATE',
        [id],
      );
      if (!turno) throw new NotFoundException('Turno no encontrado.');
      if (usuario.rol !== 'admin' && turno.empleado_id !== usuario.id) {
        throw new ForbiddenException('Solo puedes cerrar tu propio turno.');
      }
      if (turno.cerrado_en) throw new BadRequestException('El turno ya está cerrado.');

      const resumen = await this.resumen(id, manager);
      const diferencia = redondear(efectivoContado - resumen.efectivoEsperado);
      await manager.query(
        `UPDATE turno_caja
            SET cerrado_en = now(), efectivo_contado = $2, efectivo_esperado = $3, diferencia = $4,
                ventas_efectivo = $5, ventas_tarjeta = $6, devoluciones_efectivo = $7,
                num_ventas = $8, notas = $9
          WHERE id = $1`,
        [
          id,
          efectivoContado,
          resumen.efectivoEsperado,
          diferencia,
          resumen.ventasEfectivo,
          resumen.ventasTarjeta,
          resumen.devolucionesEfectivo,
          resumen.numVentas,
          notas?.trim() || null,
        ],
      );
      await this.bitacora.registrar({
        accion: 'cerrar_turno_caja',
        entidad: 'turno_caja',
        entidadId: id,
        despues: { efectivoEsperado: resumen.efectivoEsperado, efectivoContado, diferencia },
      });
    });
    return this.obtener(id, usuario);
  }

  async obtener(id: string, usuario: AuthenticatedUser): Promise<TurnoCaja> {
    const [fila] = await this.dataSource.query<FilaTurno[]>(`${SELECT_TURNO} WHERE t.id = $1`, [
      id,
    ]);
    if (!fila) throw new NotFoundException('Turno no encontrado.');
    if (usuario.rol !== 'admin' && fila.empleado_id !== usuario.id) {
      throw new ForbiddenException('Solo puedes consultar tus propios turnos.');
    }
    return this.mapear(fila);
  }

  // El administrador ve todos los cortes; el cajero solo los suyos.
  async listar(usuario: AuthenticatedUser, query: QueryTurnosDto): Promise<PaginatedTurnos> {
    const { desde, hasta, page = 1, limit = 15 } = query;
    const empleadoId = usuario.rol === 'admin' ? query.empleadoId : usuario.id;

    const condiciones: string[] = [];
    const params: unknown[] = [];
    const agregar = (sql: string, valor: unknown) => {
      params.push(valor);
      condiciones.push(sql.replace('?', `$${params.length}`));
    };
    if (empleadoId) agregar('t.empleado_id = ?', empleadoId);
    if (desde) agregar('t.abierto_en >= ?::date', desde);
    if (hasta) agregar("t.abierto_en < (?::date + interval '1 day')", hasta);
    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

    const [{ total }] = await this.dataSource.query<{ total: number }[]>(
      `SELECT COUNT(*)::int AS total FROM turno_caja t ${where}`,
      params,
    );
    const filas = await this.dataSource.query<FilaTurno[]>(
      `${SELECT_TURNO} ${where} ORDER BY t.abierto_en DESC LIMIT ${Number(limit)} OFFSET ${(Number(page) - 1) * Number(limit)}`,
      params,
    );
    return {
      data: await Promise.all(filas.map((f) => this.mapear(f))),
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.max(1, Math.ceil(total / Number(limit))),
    };
  }

  // Resumen en vivo de un turno (para el cerrado se usa la copia guardada al hacer el corte).
  // Efectivo esperado = fondo + ventas en efectivo del turno (no canceladas) − efectivo devuelto en
  // este turno por ventas de otros turnos que se cancelaron aquí.
  async resumen(
    turnoId: string,
    manager: Pick<DataSource, 'query'> = this.dataSource,
  ): Promise<ResumenTurno> {
    const [r] = await manager.query<
      { efectivo: string; tarjeta: string; devoluciones: string; num: number; fondo: string }[]
    >(
      `SELECT
         COALESCE((SELECT SUM(total) FROM venta WHERE turno_id = $1 AND estado = 'completada' AND medio_pago = 'efectivo'), 0) AS efectivo,
         COALESCE((SELECT SUM(total) FROM venta WHERE turno_id = $1 AND estado = 'completada' AND medio_pago = 'tarjeta'), 0) AS tarjeta,
         COALESCE((SELECT SUM(total) FROM venta WHERE turno_cancelacion_id = $1 AND turno_id IS DISTINCT FROM $1 AND estado = 'cancelada' AND medio_pago = 'efectivo'), 0)
           + COALESCE((SELECT SUM(monto) FROM devolucion WHERE turno_id = $1 AND medio_reembolso = 'efectivo'), 0) AS devoluciones,
         (SELECT COUNT(*)::int FROM venta WHERE turno_id = $1 AND estado = 'completada') AS num,
         (SELECT fondo_inicial FROM turno_caja WHERE id = $1) AS fondo`,
      [turnoId],
    );
    const ventasEfectivo = Number(r.efectivo);
    const devolucionesEfectivo = Number(r.devoluciones);
    return {
      numVentas: r.num,
      ventasEfectivo,
      ventasTarjeta: Number(r.tarjeta),
      devolucionesEfectivo,
      efectivoEsperado: redondear(Number(r.fondo) + ventasEfectivo - devolucionesEfectivo),
    };
  }

  private async mapear(f: FilaTurno): Promise<TurnoCaja> {
    const resumen: ResumenTurno = f.cerrado_en
      ? {
          numVentas: f.num_ventas ?? 0,
          ventasEfectivo: Number(f.ventas_efectivo),
          ventasTarjeta: Number(f.ventas_tarjeta),
          devolucionesEfectivo: Number(f.devoluciones_efectivo),
          efectivoEsperado: Number(f.efectivo_esperado),
        }
      : await this.resumen(f.id);
    return {
      id: f.id,
      empleadoId: f.empleado_id,
      empleadoNombre: f.empleado_nombre,
      abiertoEn: f.abierto_en.toISOString(),
      cerradoEn: f.cerrado_en ? f.cerrado_en.toISOString() : null,
      fondoInicial: Number(f.fondo_inicial),
      efectivoContado: f.efectivo_contado === null ? null : Number(f.efectivo_contado),
      diferencia: f.diferencia === null ? null : Number(f.diferencia),
      notas: f.notas,
      resumen,
    };
  }
}

const SELECT_TURNO = `
  SELECT t.id, t.empleado_id, e.nombre AS empleado_nombre, t.abierto_en, t.cerrado_en, t.fondo_inicial,
         t.efectivo_contado, t.efectivo_esperado, t.diferencia, t.ventas_efectivo, t.ventas_tarjeta,
         t.devoluciones_efectivo, t.num_ventas, t.notas
    FROM turno_caja t
    JOIN empleado e ON e.id = t.empleado_id`;
