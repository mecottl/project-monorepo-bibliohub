import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';

export type OrigenDevolucion = 'venta' | 'pedido';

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

export interface LineaDevolvible {
  libroId: string;
  titulo: string;
  cantidad: number;
  devuelta: number;
  disponible: number;
  reembolsoUnitario: number;
}

export interface DisponibleDevolucion {
  origen: OrigenDevolucion;
  folio: string;
  medioReembolso: 'efectivo' | 'tarjeta';
  ventanaDias: number;
  puedeDevolver: boolean;
  razon: string | null;
  lineas: LineaDevolvible[];
  devoluciones: DevolucionRegistrada[];
}

export interface FilaReporteDevolucion {
  id: string;
  fecha: string;
  canal: 'tienda' | 'en_linea';
  folio: string;
  unidades: number;
  monto: number;
  medioReembolso: 'efectivo' | 'tarjeta';
  puntosRevertidos: number;
  motivo: string | null;
  empleado: string;
}

export interface ReporteDevoluciones {
  cantidad: number;
  unidades: number;
  monto: number;
  filas: FilaReporteDevolucion[];
}

@Injectable({ providedIn: 'root' })
export class DevolucionesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/devoluciones`;

  disponible(origen: OrigenDevolucion, id: string): Observable<DisponibleDevolucion> {
    return this.http.get<DisponibleDevolucion>(`${this.baseUrl}/${origen}/${id}`);
  }

  crear(
    origen: OrigenDevolucion,
    id: string,
    items: { libroId: string; cantidad: number }[],
    motivo?: string,
  ): Observable<DevolucionRegistrada> {
    return this.http.post<DevolucionRegistrada>(this.baseUrl, {
      ...(origen === 'venta' ? { ventaId: id } : { pedidoId: id }),
      items,
      motivo: motivo || undefined,
    });
  }
}
