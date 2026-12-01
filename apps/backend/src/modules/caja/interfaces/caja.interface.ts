export interface ResumenTurno {
  /** Ventas completadas del turno (cobradas en el turno y no canceladas). */
  numVentas: number;
  ventasEfectivo: number;
  ventasTarjeta: number;
  /** Efectivo devuelto en este turno por ventas de otros turnos que se cancelaron aquí. */
  devolucionesEfectivo: number;
  /** Fondo inicial + ventas en efectivo − devoluciones. */
  efectivoEsperado: number;
}

export interface TurnoCaja {
  id: string;
  empleadoId: string;
  empleadoNombre: string;
  abiertoEn: string;
  cerradoEn: string | null;
  fondoInicial: number;
  efectivoContado: number | null;
  diferencia: number | null;
  notas: string | null;
  resumen: ResumenTurno;
}

export interface PaginatedTurnos {
  data: TurnoCaja[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
