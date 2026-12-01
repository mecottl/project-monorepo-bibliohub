import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';

export type NombreNivel = 'Bronce' | 'Plata' | 'Oro';

export interface InfoPuntos {
  nivel: {
    nivel: NombreNivel;
    multiplicador: number;
    comprasAnio: number;
    siguiente: {
      nombre: 'Plata' | 'Oro';
      desde: number;
      faltan: number;
      multiplicador: number;
    } | null;
  };
  expiracion: {
    /** Días de caducidad (0 = los puntos no caducan). */
    dias: number;
    diasAviso: number;
    porVencer: number;
    proximoVencimiento: string | null;
  };
}

@Injectable({ providedIn: 'root' })
export class PuntosService {
  private readonly http = inject(HttpClient);

  deCliente(clienteId: string): Observable<InfoPuntos> {
    return this.http.get<InfoPuntos>(`${API_BASE_URL}/puntos/cliente/${clienteId}`);
  }

  vencerAhora(): Observable<{ clientes: number; puntos: number }> {
    return this.http.post<{ clientes: number; puntos: number }>(
      `${API_BASE_URL}/puntos/vencer`,
      {},
    );
  }
}
