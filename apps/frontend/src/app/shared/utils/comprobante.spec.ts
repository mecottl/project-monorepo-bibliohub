import { describe, expect, it } from 'vitest';
import { comprobanteDeCheckout, htmlComprobante } from './comprobante';

const totales = {
  subtotal: 300,
  descuentoPuntos: 20,
  costoEnvio: 50,
  total: 330,
  puntosGanados: 33,
};
const items = [
  {
    id: 'i',
    libroId: 'l',
    cantidad: 2,
    subtotal: 300,
    libro: { id: 'l', titulo: '<b>Libro</b>', precioVenta: 150, stockActual: 3, imagenUrl: null },
  },
];

describe('comprobante', () => {
  it('arma el folio con el pedido y muestra envío, descuento y puntos', () => {
    const d = comprobanteDeCheckout('abcdef12-0000', items, totales, 'envio_a_domicilio');
    expect(d.folio).toBe('ABCDEF12');
    const html = htmlComprobante(d);
    expect(html).toContain('$330.00');
    expect(html).toContain('Envío');
    expect(html).toContain('−$20.00');
    expect(html).toContain('Puntos ganados: 33');
    expect(html).not.toContain('<b>Libro');
  });

  it('sin pedido aún el folio queda "En proceso" y omite renglones en cero', () => {
    const sinExtras = { ...totales, descuentoPuntos: 0, costoEnvio: 0, puntosGanados: 0 };
    const d = comprobanteDeCheckout(null, items, sinExtras, 'recoger_en_tienda');
    const html = htmlComprobante(d);
    expect(d.folio).toBe('En proceso');
    expect(html).not.toContain('Descuento');
    expect(html).not.toContain('Puntos ganados');
  });
});
