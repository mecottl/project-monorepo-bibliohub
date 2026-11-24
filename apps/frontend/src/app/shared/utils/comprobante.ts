import type {
  ItemCarrito,
  PedidoLinea,
  TipoEntrega,
  TotalesCheckout,
} from '@domain/pedidos/pedido.model';

// Comprobante imprimible de un pedido en línea (o compra en tienda). Se abre en una pestaña nueva
// y se lanza la impresión: "Guardar como PDF" en el diálogo genera el archivo.

export interface DatosComprobante {
  folio: string;
  fecha: string;
  items: { titulo: string; cantidad: number; precio: number; subtotal: number }[];
  subtotal: number;
  descuentoPuntos: number;
  costoEnvio: number;
  total: number;
  puntosGanados: number;
  pago: string;
  entrega: string;
}

const folioDe = (id: string) => id.slice(0, 8).toUpperCase();
const textoEntrega = (t: TipoEntrega) =>
  t === 'envio_a_domicilio' ? 'Envío a domicilio' : 'Recoger en tienda';

export function comprobanteDePedido(p: PedidoLinea): DatosComprobante {
  return {
    folio: folioDe(p.id),
    fecha: p.fecha,
    items: (p.detalles ?? []).map((d) => ({
      titulo: d.libro?.titulo ?? 'Libro',
      cantidad: d.cantidad,
      precio: Number(d.precioUnitario),
      subtotal: Number(d.subtotalLinea),
    })),
    subtotal: Number(p.subtotal),
    descuentoPuntos: Number(p.descuentoPuntos),
    costoEnvio: Number(p.costoEnvio),
    total: Number(p.total),
    puntosGanados: p.puntosGanados,
    pago:
      p.origen === 'tienda'
        ? p.medioPago === 'efectivo'
          ? 'Efectivo'
          : 'Tarjeta'
        : p.estadoPago === 'pagado'
          ? 'Tarjeta (pagado)'
          : p.estadoPago,
    entrega: p.origen === 'tienda' ? 'Compra en tienda' : textoEntrega(p.tipoEntrega),
  };
}

/** Comprobante al terminar el pago: se arma con lo que había en el carrito antes de vaciarlo. */
export function comprobanteDeCheckout(
  pedidoId: string | null,
  items: ItemCarrito[],
  totales: TotalesCheckout,
  tipoEntrega: TipoEntrega,
): DatosComprobante {
  return {
    folio: pedidoId ? folioDe(pedidoId) : 'En proceso',
    fecha: new Date().toISOString(),
    items: items.map((i) => ({
      titulo: i.libro.titulo,
      cantidad: i.cantidad,
      precio: Number(i.libro.precioVenta),
      subtotal: Number(i.subtotal),
    })),
    subtotal: totales.subtotal,
    descuentoPuntos: totales.descuentoPuntos,
    costoEnvio: totales.costoEnvio,
    total: totales.total,
    puntosGanados: totales.puntosGanados,
    pago: 'Tarjeta (pagado)',
    entrega: textoEntrega(tipoEntrega),
  };
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const mxn = (n: number) => '$' + n.toFixed(2);

export function htmlComprobante(d: DatosComprobante): string {
  const filas = d.items
    .map(
      (i) =>
        '<tr><td>' +
        esc(i.titulo) +
        '</td><td class="n">' +
        i.cantidad +
        '</td><td class="n">' +
        mxn(i.precio) +
        '</td><td class="n">' +
        mxn(i.subtotal) +
        '</td></tr>',
    )
    .join('');
  const fecha = new Date(d.fecha).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const extra = (etiqueta: string, valor: number, signo = '') =>
    valor > 0 ? '<dt>' + etiqueta + '</dt><dd>' + signo + mxn(valor) + '</dd>' : '';
  return (
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Comprobante ' +
    esc(d.folio) +
    '</title><style>' +
    '@page{size:A5;margin:12mm}' +
    'body{margin:0;font-family:Arial,sans-serif;color:#000;font-size:11pt}' +
    'h1{margin:0;font-size:18pt}.sub{margin:2px 0 12px;color:#555}' +
    'dl{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:0 0 12px}' +
    'dt{color:#555}dd{margin:0;text-align:right}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:12px}' +
    'th,td{padding:5px 4px;border-bottom:1px solid #ccc;text-align:left}' +
    '.n{text-align:right}.tot{font-size:14pt;font-weight:bold;color:#000}' +
    '</style></head><body><h1>BiblioHub</h1><p class="sub">Comprobante de compra</p>' +
    '<dl><dt>Folio</dt><dd>' +
    esc(d.folio) +
    '</dd><dt>Fecha</dt><dd>' +
    esc(fecha) +
    '</dd><dt>Entrega</dt><dd>' +
    esc(d.entrega) +
    '</dd><dt>Pago</dt><dd>' +
    esc(d.pago) +
    '</dd></dl>' +
    '<table><thead><tr><th>Libro</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Subtotal</th></tr></thead><tbody>' +
    filas +
    '</tbody></table>' +
    '<dl><dt>Subtotal</dt><dd>' +
    mxn(d.subtotal) +
    '</dd>' +
    extra('Envío', d.costoEnvio) +
    extra('Descuento por puntos', d.descuentoPuntos, '−') +
    '<dt class="tot">Total</dt><dd class="tot">' +
    mxn(d.total) +
    '</dd></dl>' +
    (d.puntosGanados > 0 ? '<p>Puntos ganados: ' + d.puntosGanados + '</p>' : '') +
    '</body></html>'
  );
}

/** Devuelve false si el navegador bloqueó la ventana emergente. */
export function imprimirComprobante(d: DatosComprobante): boolean {
  const ventana = window.open('', '_blank');
  if (!ventana) return false;
  ventana.document.write(htmlComprobante(d));
  ventana.document.close();
  ventana.focus();
  ventana.print();
  return true;
}
