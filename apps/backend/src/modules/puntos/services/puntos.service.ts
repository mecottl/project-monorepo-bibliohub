import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BitacoraService } from '@modules/bitacora/services/bitacora.service';
import { ConfiguracionService } from '@modules/configuracion/services/configuracion.service';
import { CONFIG } from '@modules/configuracion/config-claves';
import {
  NivelInfo,
  UmbralesNivel,
  calcularVencimientos,
  siguienteNivel,
} from '../utils/vencimientos';

export interface InfoPuntosCliente {
  nivel: NivelInfo & {
    siguiente: ReturnType<typeof siguienteNivel>;
  };
  expiracion: {
    /** Días de caducidad configurados (0 = los puntos no caducan). */
    dias: number;
    diasAviso: number;
    porVencer: number;
    proximoVencimiento: string | null;
  };
}

const CADA_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class PuntosService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PuntosService.name);
  private temporizador?: NodeJS.Timeout;

  constructor(
    private readonly dataSource: DataSource,
    private readonly configuracion: ConfiguracionService,
    private readonly bitacora: BitacoraService,
  ) {}

  // Aplica el vencimiento de puntos al arrancar y cada 6 horas (no en pruebas).
  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    setTimeout(() => void this.expirarVencidos(), 30_000).unref();
    this.temporizador = setInterval(() => void this.expirarVencidos(), CADA_MS);
    this.temporizador.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.temporizador);
  }

  private async umbrales(): Promise<UmbralesNivel> {
    const [plataDesde, oroDesde, multiplicadorPlata, multiplicadorOro] = await Promise.all([
      this.configuracion.valorNumerico(CONFIG.nivelPlataDesde, 3000),
      this.configuracion.valorNumerico(CONFIG.nivelOroDesde, 8000),
      this.configuracion.valorNumerico(CONFIG.multiplicadorPlata, 1.25),
      this.configuracion.valorNumerico(CONFIG.multiplicadorOro, 1.5),
    ]);
    return { plataDesde, oroDesde, multiplicadorPlata, multiplicadorOro };
  }

  /** Nivel actual del cliente (misma función SQL que usa la acumulación) y puntos por vencer. */
  async info(clienteId: string): Promise<InfoPuntosCliente> {
    const [fila] = await this.dataSource.query<
      { nivel: NivelInfo['nivel']; multiplicador: string; compras_anio: string }[]
    >('SELECT nivel, multiplicador, compras_anio FROM nivel_cliente($1)', [clienteId]);
    const nivel: NivelInfo = {
      nivel: fila.nivel,
      multiplicador: Number(fila.multiplicador),
      comprasAnio: Number(fila.compras_anio),
    };
    const dias = await this.configuracion.valorNumerico(CONFIG.diasExpiracionPuntos, 0);
    const diasAviso = await this.configuracion.valorNumerico(CONFIG.diasAvisoExpiracion, 30);
    const v = await this.vencimientosDe(clienteId, dias, diasAviso);
    return {
      nivel: { ...nivel, siguiente: siguienteNivel(nivel, await this.umbrales()) },
      expiracion: {
        dias,
        diasAviso,
        porVencer: v.porVencer,
        proximoVencimiento: v.proximoVencimiento?.toISOString() ?? null,
      },
    };
  }

  private async vencimientosDe(clienteId: string, dias: number, diasAviso: number) {
    if (dias <= 0)
      return calcularVencimientos({
        ganados: [],
        consumido: 0,
        hoy: new Date(),
        diasExpiracion: 0,
        diasAviso,
      });
    const ganados = await this.dataSource.query<{ fecha: Date; puntos: number }[]>(
      `SELECT fecha, puntos FROM transaccion_puntos WHERE cliente_id = $1 AND tipo = 'ganado' ORDER BY fecha`,
      [clienteId],
    );
    const [{ consumido }] = await this.dataSource.query<{ consumido: string }[]>(
      `SELECT COALESCE(SUM(puntos), 0) AS consumido FROM transaccion_puntos WHERE cliente_id = $1 AND tipo = 'canjeado'`,
      [clienteId],
    );
    return calcularVencimientos({
      ganados,
      consumido: Number(consumido),
      hoy: new Date(),
      diasExpiracion: dias,
      diasAviso,
    });
  }

  /**
   * Descuenta los puntos vencidos con un movimiento `canjeado` («Puntos vencidos»): el saldo sigue
   * siendo recalculable desde transaccion_puntos. Devuelve cuántos clientes y puntos se vencieron.
   */
  async expirarVencidos(): Promise<{ clientes: number; puntos: number }> {
    try {
      const dias = await this.configuracion.valorNumerico(CONFIG.diasExpiracionPuntos, 0);
      if (dias <= 0) return { clientes: 0, puntos: 0 };

      const candidatos = await this.dataSource.query<{ cliente_id: string }[]>(
        `SELECT DISTINCT cliente_id FROM transaccion_puntos
          WHERE tipo = 'ganado' AND fecha <= now() - ($1::int * interval '1 day')`,
        [dias],
      );
      let clientes = 0;
      let puntos = 0;
      for (const { cliente_id } of candidatos) {
        const v = await this.vencimientosDe(cliente_id, dias, 0);
        if (v.vencidos <= 0) continue;
        const aplicados = await this.dataSource.transaction(async (manager) => {
          const [c] = await manager.query<{ puntos_saldo: number }[]>(
            'SELECT puntos_saldo FROM cliente WHERE id = $1 FOR UPDATE',
            [cliente_id],
          );
          const cantidad = Math.min(v.vencidos, c?.puntos_saldo ?? 0);
          if (cantidad <= 0) return 0;
          await manager.query(
            `INSERT INTO transaccion_puntos (cliente_id, tipo, puntos, canal, concepto)
             VALUES ($1, 'canjeado', $2, 'online', 'Puntos vencidos')`,
            [cliente_id, cantidad],
          );
          return cantidad;
        });
        if (aplicados > 0) {
          clientes += 1;
          puntos += aplicados;
        }
      }
      if (puntos > 0) {
        this.logger.log(`Puntos vencidos: ${puntos} de ${clientes} clientes`);
        await this.bitacora.registrar({
          accion: 'vencer_puntos',
          entidad: 'cliente',
          despues: { clientes, puntos, dias },
        });
      }
      return { clientes, puntos };
    } catch (error) {
      this.logger.error('No se pudieron vencer los puntos', error as Error);
      return { clientes: 0, puntos: 0 };
    }
  }
}
