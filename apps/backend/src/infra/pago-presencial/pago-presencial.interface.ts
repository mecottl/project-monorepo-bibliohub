export type EstadoCobro = 'pendiente' | 'aprobado' | 'rechazado' | 'cancelado';

export interface ResultadoCobro {
  estado: EstadoCobro;
  /** Monto cobrado en centavos (para comprobar que coincide con el total de la venta). */
  monto: number;
  detalle?: string;
}

// Cobro con tarjeta en una terminal física. Cada proveedor (Stripe Terminal hoy; Clip u otro
// mañana) implementa esta interfaz y se enlaza al token PAGO_PRESENCIAL en pago-presencial.module.ts.
export interface PagoPresencial {
  /** Manda el cobro a la terminal y devuelve la referencia con la que se consulta/cancela/reembolsa. */
  iniciar(montoCentavos: number): Promise<string>;
  estado(referencia: string): Promise<ResultadoCobro>;
  /** Cancela un cobro que todavía no se aprueba. */
  cancelar(referencia: string): Promise<void>;
  /** Reembolsa el cobro completo, o solo `montoCentavos` en una devolución parcial. */
  reembolsar(referencia: string, montoCentavos?: number): Promise<void>;
}

export const PAGO_PRESENCIAL = Symbol('PAGO_PRESENCIAL');
