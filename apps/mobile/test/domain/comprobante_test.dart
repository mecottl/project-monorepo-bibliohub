import 'package:bibliohub/domain/pedidos/comprobante.dart';
import 'package:bibliohub/domain/pedidos/pedido.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/pedidos_falsos.dart';

void main() {
  test('el comprobante de un pedido en línea trae folio, libros y totales', () {
    final p = Pedido.fromJson(
      jsonPedidoOnline(tipoEntrega: 'envio_a_domicilio', conDireccion: true),
      origen: OrigenPedido.online,
    );
    final texto = comprobanteTexto(p);
    expect(texto, contains('Folio: ABCDEF12'));
    expect(texto, contains('Envío a domicilio'));
    expect(texto, contains('La Ley del Amor'));
    expect(texto, contains('Envío: \$80.00'));
    expect(texto, contains('Descuento por puntos: -\$20.00'));
    expect(texto, contains('Total: \$390.94'));
    expect(texto, contains('Puntos ganados: 31'));
  });
}
