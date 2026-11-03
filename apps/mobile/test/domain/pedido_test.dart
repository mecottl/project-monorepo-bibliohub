import 'package:bibliohub/domain/pedidos/checkout.dart';
import 'package:bibliohub/domain/pedidos/pedido.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/pedidos_falsos.dart';

void main() {
  test('un pedido en línea se lee de la respuesta de la API', () {
    final p = Pedido.fromJson(
      jsonPedidoOnline(tipoEntrega: 'envio_a_domicilio', conDireccion: true),
      origen: OrigenPedido.online,
    );
    expect(p.numeroOrden, 'ABCDEF12');
    expect(p.estado, EstadoPedido.enPreparacion);
    expect(p.tipoEntrega, TipoEntrega.envioADomicilio);
    expect(p.totales.subtotal, 330.94);
    expect(p.totales.descuentoPuntos, 20.0);
    expect(p.totales.costoEnvio, 80.0);
    expect(p.totales.total, 390.94);
    expect(p.totales.puntosGanados, 31);
    expect(
      p.direccion!.resumen,
      'Calle 5 de Mayo 10, Centro, Mérida, Yucatán, CP 97000',
    );
    expect(p.lineas.single.titulo, 'La Ley del Amor');
    expect(p.unidades, 1);
    expect(p.activo, isTrue);
    expect(p.etiquetaEstado, 'En preparación');
  });

  test('una compra en tienda nunca está "activa" y se etiqueta aparte', () {
    final t = Pedido.fromJson(jsonCompraTienda(), origen: OrigenPedido.tienda);
    expect(t.esTienda, isTrue);
    expect(t.activo, isFalse);
    expect(t.etiquetaEstado, 'Compra en tienda');
    expect(t.medioPago, 'efectivo');
    expect(t.unidades, 2);

    final c = Pedido.fromJson(
      jsonCompraTienda(estado: 'cancelado'),
      origen: OrigenPedido.tienda,
    );
    expect(c.etiquetaEstado, 'Cancelada');
  });

  test('solo está activo un pedido en línea sin entregar ni cancelar', () {
    expect(pedidoOnline(estado: 'recibido').activo, isTrue);
    expect(pedidoOnline(estado: 'enviado').activo, isTrue);
    expect(pedidoOnline(estado: 'entregado').activo, isFalse);
    expect(pedidoOnline(estado: 'cancelado').activo, isFalse);
  });

  test('recoger en tienda no pasa por "Enviado"', () {
    expect(pasosRastreo(TipoEntrega.recogerEnTienda), [
      EstadoPedido.recibido,
      EstadoPedido.enPreparacion,
      EstadoPedido.listo,
      EstadoPedido.entregado,
    ]);
    expect(
      pasosRastreo(TipoEntrega.envioADomicilio),
      contains(EstadoPedido.enviado),
    );
  });

  test('un estado desconocido cae en "recibido" en lugar de fallar', () {
    expect(EstadoPedido.desde('algo_nuevo'), EstadoPedido.recibido);
    expect(EstadoPedido.desde(null), EstadoPedido.recibido);
  });

  test('etiquetas de pago', () {
    expect(etiquetaEstadoPago('pagado'), 'Pagado');
    expect(etiquetaEstadoPago('reembolsado'), 'Reembolsado');
    expect(etiquetaMedioPago('efectivo'), 'Efectivo');
    expect(etiquetaMedioPago('tarjeta'), 'Tarjeta');
  });
}
