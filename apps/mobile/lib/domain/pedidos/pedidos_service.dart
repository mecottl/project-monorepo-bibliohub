import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import 'pedido.dart';

/// Historial del cliente: pedidos en línea y compras en la tienda física.
class PedidosApi {
  PedidosApi(this._dio);

  final Dio _dio;

  Future<List<Pedido>> enLinea() async {
    final r = await _llamar(() => _dio.get<List<dynamic>>('/pedidos'));
    return [
      for (final p in r.data!)
        Pedido.fromJson(p as Map<String, dynamic>, origen: OrigenPedido.online),
    ];
  }

  Future<List<Pedido>> deTienda() async {
    final r = await _llamar(
      () => _dio.get<List<dynamic>>('/cuenta/compras-tienda'),
    );
    return [
      for (final p in r.data!)
        Pedido.fromJson(p as Map<String, dynamic>, origen: OrigenPedido.tienda),
    ];
  }

  Future<Pedido> detalle(OrigenPedido origen, String id) async {
    final ruta = origen == OrigenPedido.tienda
        ? '/cuenta/compras-tienda/$id'
        : '/pedidos/$id';
    final r = await _llamar(() => _dio.get<Map<String, dynamic>>(ruta));
    return Pedido.fromJson(r.data!, origen: origen);
  }

  Future<Response<T>> _llamar<T>(
    Future<Response<T>> Function() peticion,
  ) async {
    try {
      return await peticion();
    } catch (e) {
      throw ApiException.desde(e);
    }
  }
}

final pedidosApiProvider = Provider<PedidosApi>(
  (ref) => PedidosApi(ref.watch(dioProvider)),
);

/// Pedidos en línea y compras en tienda juntos, del más reciente al más antiguo. Si las
/// compras en tienda fallan no se pierde el historial en línea.
final historialProvider = FutureProvider.autoDispose<List<Pedido>>((ref) async {
  final api = ref.watch(pedidosApiProvider);
  final resultados = await Future.wait([
    api.enLinea(),
    api.deTienda().then((l) => l, onError: (_) => <Pedido>[]),
  ]);
  return [...resultados[0], ...resultados[1]]
    ..sort((a, b) => b.fecha.compareTo(a.fecha));
});

typedef ClavePedido = (OrigenPedido origen, String id);

final pedidoProvider = FutureProvider.autoDispose.family<Pedido, ClavePedido>(
  (ref, clave) => ref.watch(pedidosApiProvider).detalle(clave.$1, clave.$2),
);
