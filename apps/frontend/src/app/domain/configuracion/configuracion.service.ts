import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';

export interface ParametroConfiguracion {
  clave: string;
  valor: string;
  tipoDato: 'integer' | 'numeric' | 'text' | 'boolean';
  descripcion: string | null;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/configuracion`;

  listar(): Observable<ParametroConfiguracion[]> {
    return this.http.get<ParametroConfiguracion[]>(this.baseUrl);
  }

  actualizar(clave: string, valor: string): Observable<ParametroConfiguracion> {
    return this.http.patch<ParametroConfiguracion>(`${this.baseUrl}/${clave}`, { valor });
  }
}
