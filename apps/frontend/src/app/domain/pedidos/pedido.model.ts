import type { DevolucionRegistrada } from '@domain/devoluciones/devoluciones.service';
export interface ItemCarrito {
  id: string;
  libroId: string;
  cantidad: number;
  libro: {
    id: string;
    titulo: string;
    precioVenta: number;
    stockActual: number;
    imagenUrl: string | null;
  };
  subtotal: number;
}

export interface Carrito {
  id: string;
  items: ItemCarrito[];
  totalItems: number;
  subtotal: number;
}

export type TipoEntrega = 'recoger_en_tienda' | 'envio_a_domicilio';

export interface DireccionEntrega {
  id: string;
  clienteId: string;
  alias: string;
  calle: string;
  colonia: string | null;
  ciudad: string;
  estado: string;
  codigoPostal: string;
  referencias: string | null;
  esPrincipal: boolean;
  activo: boolean;
  createdAt: string;
}

export type CreateDireccionPayload = Pick<
  DireccionEntrega,
  'calle' | 'ciudad' | 'estado' | 'codigoPostal'
> &
  Partial<Pick<DireccionEntrega, 'alias' | 'colonia' | 'referencias' | 'esPrincipal'>>;

export interface TotalesCheckout {
  subtotal: number;
  descuentoPuntos: number;
  costoEnvio: number;
  total: number;
  puntosGanados: number;
}

export interface IniciarCheckoutResult {
  clientSecret: string;
  totales: TotalesCheckout;
}

export interface CheckoutPayload {
  tipoEntrega: TipoEntrega;
  direccionId?: string;
  puntosUsados?: number;
  /** Tarjeta guardada (pm_...) con la que se paga. */
  metodoPagoId?: string;
  /** Guardar la tarjeta nueva para futuras compras. */
  guardarTarjeta?: boolean;
}

export interface CheckoutInvitadoPayload {
  telefono?: string;
  email?: string;
  tipoEntrega: TipoEntrega;
  direccion?: CreateDireccionPayload;
  items: { libroId: string; cantidad: number }[];
}

export type EstadoPedidoLinea =
  | 'recibido'
  | 'en_preparacion'
  | 'listo'
  | 'enviado'
  | 'entregado'
  | 'cancelado';

export interface DetallePedidoLinea {
  id: string;
  libroId: string;
  libro?: { id: string; titulo: string; imagenUrl?: string | null };
  cantidad: number;
  precioUnitario: number;
  subtotalLinea: number;
}

export interface PedidoLinea {
  id: string;
  // Solo en el listado de admin/cajero.
  cliente?: { id: string; nombre: string | null; telefono: string };
  // 'tienda' = venta física (POS) ligada al cliente; sin rastreo.
  origen?: 'online' | 'tienda';
  medioPago?: 'efectivo' | 'tarjeta';
  // Contacto que dejó un invitado (puede no coincidir con el cliente del pedido).
  contactoTelefono?: string | null;
  contactoEmail?: string | null;
  fecha: string;
  estado: EstadoPedidoLinea;
  tipoEntrega: TipoEntrega;
  subtotal: number;
  descuentoPuntos: number;
  costoEnvio: number;
  total: number;
  puntosGanados: number;
  estadoPago: 'pendiente' | 'pagado' | 'fallido' | 'reembolsado';
  direccion?: DireccionEntrega | null;
  detalles?: DetallePedidoLinea[];
  // Devoluciones parciales ya reembolsadas (detalle de compra del cliente).
  devoluciones?: DevolucionRegistrada[];
}
