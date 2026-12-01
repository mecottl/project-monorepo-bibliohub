import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';

export interface ResumenTurno {
  numVentas: number;
  ventasEfectivo: number;
  ventasTarjeta: number;
  devolucionesEfectivo: number;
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

export interface TurnosQuery {
  desde?: string;
  hasta?: string;
  empleadoId?: string;
  page?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class CajaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/caja`;

  turnoActual(): Observable<{ turno: TurnoCaja | null }> {
    return this.http.get<{ turno: TurnoCaja | null }>(`${this.baseUrl}/turno-actual`);
  }

  abrir(fondoInicial: number): Observable<TurnoCaja> {
    return this.http.post<TurnoCaja>(`${this.baseUrl}/turnos`, { fondoInicial });
  }

  cerrar(id: string, efectivoContado: number, notas?: string): Observable<TurnoCaja> {
    return this.http.post<TurnoCaja>(`${this.baseUrl}/turnos/${id}/cerrar`, {
      efectivoContado,
      notas: notas || undefined,
    });
  }

  listar(query: TurnosQuery): Observable<PaginatedTurnos> {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(query)) {
      if (valor !== undefined && valor !== null && valor !== '')
        params = params.set(clave, String(valor));
    }
    return this.http.get<PaginatedTurnos>(`${this.baseUrl}/turnos`, { params });
  }
}
