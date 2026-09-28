import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';
import {
  AjustePuntosPayload,
  Cliente,
  ClientesQuery,
  ConsultaTelefono,
  PaginatedClientes,
  UpdateClientePayload,
} from '@domain/clientes/cliente.model';
import { MovimientoPuntos } from '@domain/cuenta/cuenta.service';

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/clientes`;

  consultarPorTelefono(telefono: string): Observable<ConsultaTelefono> {
    return this.http.get<ConsultaTelefono>(`${this.baseUrl}/telefono/${telefono}`);
  }

  buscarClientes(query: ClientesQuery): Observable<PaginatedClientes> {
    let params = new HttpParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return this.http.get<PaginatedClientes>(this.baseUrl, { params });
  }

  obtenerCliente(id: string): Observable<Cliente> {
    return this.http.get<Cliente>(`${this.baseUrl}/${id}`);
  }

  actualizarCliente(id: string, payload: UpdateClientePayload): Observable<Cliente> {
    return this.http.patch<Cliente>(`${this.baseUrl}/${id}`, payload);
  }

  ajustarPuntos(id: string, payload: AjustePuntosPayload): Observable<Cliente> {
    return this.http.post<Cliente>(`${this.baseUrl}/${id}/ajuste-puntos`, payload);
  }

  movimientosPuntos(id: string): Observable<MovimientoPuntos[]> {
    return this.http.get<MovimientoPuntos[]>(`${this.baseUrl}/${id}/puntos`);
  }
}
