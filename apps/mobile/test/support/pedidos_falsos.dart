import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/pedidos/pedido.dart';
import 'package:bibliohub/domain/pedidos/pedidos_service.dart';
import 'package:dio/dio.dart';

/// JSON de un pedido en línea como lo devuelve `GET /pedidos`.
Map<String, dynamic> jsonPedidoOnline({
  String id = 'abcdef12-0000-0000-0000-000000000001',
  String estado = 'en_preparacion',
  String tipoEntrega = 'recoger_en_tienda',
  String fecha = '2026-11-03T15:10:00.000Z',
  String estadoPago = 'pagado',
  bool conDireccion = false,
}) => {
  'id': id,
  'fecha': fecha,
  'estado': estado,
  'tipoEntrega': tipoEntrega,
  'subtotal': '330.94',
  'descuentoPuntos': '20.00',
  'costoEnvio': tipoEntrega == 'envio_a_domicilio' ? '80.00' : '0.00',
  'total': tipoEntrega == 'envio_a_domicilio' ? '390.94' : '310.94',
  'puntosUsados': 20,
  'puntosGanados': 31,
  'estadoPago': estadoPago,
  'direccion': conDireccion
      ? {
          'id': 'd1',
          'alias': 'Casa',
          'calle': 'Calle 5 de Mayo 10',
          'colonia': 'Centro',
          'ciudad': 'Mérida',
          'estado': 'Yucatán',
          'codigoPostal': '97000',
          'esPrincipal': true,
        }
      : null,
  'detalles': [
    {
      'id': 'x1',
      'libroId': 'l1',
      'cantidad': 1,
      'precioUnitario': '330.94',
      'subtotalLinea': '330.94',
      'libro': {'id': 'l1', 'titulo': 'La Ley del Amor', 'imagenUrl': null},
    },
  ],
};

/// JSON de una compra en tienda como lo devuelve `GET /cuenta/compras-tienda`.
Map<String, dynamic> jsonCompraTienda({
  String id = 'fedcba98-0000-0000-0000-000000000002',
  String estado = 'entregado',
  String fecha = '2026-10-20T12:00:00.000Z',
}) => {
  'id': id,
  'origen': 'tienda',
  'fecha': fecha,
  'estado': estado,
  'tipoEntrega': 'recoger_en_tienda',
  'subtotal': 200,
  'descuentoPuntos': 0,
  'costoEnvio': 0,
  'total': 200,
  'puntosGanados': 20,
  'estadoPago': 'pagado',
  'medioPago': 'efectivo',
  'direccion': null,
  'detalles': [
    {
      'id': 'y1',
      'libroId': 'l2',
      'cantidad': 2,
      'precioUnitario': 100,
      'subtotalLinea': 200,
      'libro': {'id': 'l2', 'titulo': 'Libro 2', 'imagenUrl': null},
    },
  ],
};

Pedido pedidoOnline({
  String estado = 'en_preparacion',
  String tipoEntrega = 'recoger_en_tienda',
}) => Pedido.fromJson(
  jsonPedidoOnline(estado: estado, tipoEntrega: tipoEntrega),
  origen: OrigenPedido.online,
);

/// API de pedidos en memoria.
class PedidosApiFalsa extends PedidosApi {
  PedidosApiFalsa({
    this.online = const [],
    this.tienda = const [],
    this.fallaTienda = false,
    this.detalleFalla,
  }) : super(Dio());

  final List<Pedido> online;
  final List<Pedido> tienda;
  final bool fallaTienda;
  final ApiException? detalleFalla;

  @override
  Future<List<Pedido>> enLinea() async => online;

  @override
  Future<List<Pedido>> deTienda() async {
    if (fallaTienda) throw const ApiException('sin conexión');
    return tienda;
  }

  @override
  Future<Pedido> detalle(OrigenPedido origen, String id) async {
    if (detalleFalla != null) throw detalleFalla!;
    return [...online, ...tienda].firstWhere((p) => p.id == id);
  }
}
