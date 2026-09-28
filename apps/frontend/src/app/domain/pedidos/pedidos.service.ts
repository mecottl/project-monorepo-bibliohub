import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/api.config';
import {
  CheckoutInvitadoPayload,
  CheckoutPayload,
  CreateDireccionPayload,
  DireccionEntrega,
  EstadoPedidoLinea,
  IniciarCheckoutResult,
  TotalesCheckout,
  PedidoLinea,
  TipoEntrega,
} from '@domain/pedidos/pedido.model';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_BASE_URL;

  listarDirecciones(): Observable<DireccionEntrega[]> {
    return this.http.get<DireccionEntrega[]>(`${this.baseUrl}/direcciones`);
  }

  crearDireccion(payload: CreateDireccionPayload): Observable<DireccionEntrega> {
    return this.http.post<DireccionEntrega>(`${this.baseUrl}/direcciones`, payload);
  }

  eliminarDireccion(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/direcciones/${id}`);
  }

  iniciarCheckout(payload: CheckoutPayload): Observable<IniciarCheckoutResult> {
    return this.http.post<IniciarCheckoutResult>(`${this.baseUrl}/pedidos/checkout`, payload);
  }

  // Vista previa de totales (con puntos) para el paso de pago; no crea ningún cobro.
  totalesPrevios(payload: {
    tipoEntrega: TipoEntrega;
    puntosUsados?: number;
  }): Observable<TotalesCheckout> {
    return this.http.post<TotalesCheckout>(`${this.baseUrl}/pedidos/checkout/totales`, payload);
  }

  confirmarPago(paymentIntentId: string): Observable<{ pedidoId: string | null }> {
    return this.http.post<{ pedidoId: string | null }>(`${this.baseUrl}/pedidos/confirmar-pago`, {
      paymentIntentId,
    });
  }

  actualizarDireccion(
    id: string,
    cambios: Partial<CreateDireccionPayload>,
  ): Observable<DireccionEntrega> {
    return this.http.patch<DireccionEntrega>(`${this.baseUrl}/direcciones/${id}`, cambios);
  }

  obtenerPedidoAdmin(id: string): Observable<PedidoLinea> {
    return this.http.get<PedidoLinea>(`${this.baseUrl}/admin/pedidos/${id}`);
  }

  listarPedidosAdmin(estado?: EstadoPedidoLinea): Observable<PedidoLinea[]> {
    return this.http.get<PedidoLinea[]>(`${this.baseUrl}/admin/pedidos`, {
      params: estado ? { estado } : {},
    });
  }

  cambiarEstado(
    id: string,
    estado: EstadoPedidoLinea,
  ): Observable<{ id: string; estado: EstadoPedidoLinea }> {
    return this.http.patch<{ id: string; estado: EstadoPedidoLinea }>(
      `${this.baseUrl}/admin/pedidos/${id}/estado`,
      { estado },
    );
  }

  listarPedidos(): Observable<PedidoLinea[]> {
    return this.http.get<PedidoLinea[]>(`${this.baseUrl}/pedidos`);
  }

  obtenerPedido(id: string): Observable<PedidoLinea> {
    return this.http.get<PedidoLinea>(`${this.baseUrl}/pedidos/${id}`);
  }

  // Compra sin cuenta: el carrito viaja completo y el cliente se identifica solo por teléfono.
  iniciarCheckoutInvitado(payload: CheckoutInvitadoPayload): Observable<IniciarCheckoutResult> {
    return this.http.post<IniciarCheckoutResult>(
      `${this.baseUrl}/pedidos/invitado/checkout`,
      payload,
    );
  }

  confirmarPagoInvitado(paymentIntentId: string): Observable<{ pedidoId: string | null }> {
    return this.http.post<{ pedidoId: string | null }>(
      `${this.baseUrl}/pedidos/invitado/confirmar-pago`,
      { paymentIntentId },
    );
  }

  listarPedidosDeCliente(clienteId: string): Observable<PedidoLinea[]> {
    return this.http.get<PedidoLinea[]>(`${this.baseUrl}/admin/clientes/${clienteId}/pedidos`);
  }
}
