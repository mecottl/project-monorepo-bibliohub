import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import '../carrito/carrito.dart';
import 'checkout.dart';

/// Endpoints del checkout (los mismos que usa la tienda web).
class CheckoutApi {
  CheckoutApi(this._dio);

  final Dio _dio;

  Future<List<Direccion>> direcciones() async {
    final r = await _llamar(() => _dio.get<List<dynamic>>('/direcciones'));
    return [
      for (final d in r.data!) Direccion.fromJson(d as Map<String, dynamic>),
    ];
  }

  Future<Direccion> crearDireccion(NuevaDireccion direccion) async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>(
        '/direcciones',
        data: direccion.aJson(),
      ),
    );
    return Direccion.fromJson(r.data!);
  }

  /// Edita una dirección; con `principal` la marca como predeterminada.
  Future<void> actualizarDireccion(
    String id, {
    NuevaDireccion? datos,
    bool? principal,
  }) => _llamar(
    () => _dio.patch<Map<String, dynamic>>(
      '/direcciones/$id',
      data: {...?datos?.aJson(), 'esPrincipal': ?principal},
    ),
  );

  Future<void> eliminarDireccion(String id) =>
      _llamar(() => _dio.delete<Map<String, dynamic>>('/direcciones/$id'));

  Future<List<TarjetaGuardada>> tarjetas() async {
    final r = await _llamar(() => _dio.get<List<dynamic>>('/cuenta/tarjetas'));
    return [
      for (final t in r.data!)
        TarjetaGuardada.fromJson(t as Map<String, dynamic>),
    ];
  }

  Future<int> puntosSaldo() async {
    final r = await _llamar(
      () => _dio.get<Map<String, dynamic>>('/cuenta/perfil'),
    );
    return (r.data!['puntosSaldo'] as num).toInt();
  }

  Future<TotalesCheckout> totales(TipoEntrega entrega, int puntos) async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>(
        '/pedidos/checkout/totales',
        data: {'tipoEntrega': entrega.valor, 'puntosUsados': puntos},
      ),
    );
    return TotalesCheckout.fromJson(r.data!);
  }

  Future<CobroIniciado> iniciar({
    required TipoEntrega entrega,
    String? direccionId,
    int puntos = 0,
    String? metodoPagoId,
    bool guardarTarjeta = false,
  }) async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>(
        '/pedidos/checkout',
        data: {
          'tipoEntrega': entrega.valor,
          'direccionId': ?direccionId,
          'puntosUsados': puntos,
          'metodoPagoId': ?metodoPagoId,
          if (guardarTarjeta && metodoPagoId == null) 'guardarTarjeta': true,
        },
      ),
    );
    return CobroIniciado.fromJson(r.data!);
  }

  /// Compra sin cuenta: el carrito viaja completo y teléfono/correo son opcionales.
  Future<CobroIniciado> iniciarInvitado({
    required TipoEntrega entrega,
    required List<ItemCarrito> items,
    NuevaDireccion? direccion,
    String? telefono,
    String? email,
  }) async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>(
        '/pedidos/invitado/checkout',
        data: {
          'tipoEntrega': entrega.valor,
          if (telefono != null && telefono.isNotEmpty) 'telefono': telefono,
          if (email != null && email.isNotEmpty) 'email': email,
          if (direccion != null) 'direccion': direccion.aJson(),
          'items': [
            for (final i in items)
              {'libroId': i.libroId, 'cantidad': i.cantidad},
          ],
        },
      ),
    );
    return CobroIniciado.fromJson(r.data!);
  }

  /// Verifica el pago con Stripe y crea el pedido (idempotente). Devuelve el id del pedido.
  Future<String?> confirmarPago(
    String paymentIntentId, {
    required bool invitado,
  }) async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>(
        invitado
            ? '/pedidos/invitado/confirmar-pago'
            : '/pedidos/confirmar-pago',
        data: {'paymentIntentId': paymentIntentId},
      ),
    );
    return r.data!['pedidoId'] as String?;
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

final checkoutApiProvider = Provider<CheckoutApi>(
  (ref) => CheckoutApi(ref.watch(dioProvider)),
);

final direccionesProvider = FutureProvider.autoDispose<List<Direccion>>(
  (ref) => ref.watch(checkoutApiProvider).direcciones(),
);

final tarjetasProvider = FutureProvider.autoDispose<List<TarjetaGuardada>>(
  (ref) => ref.watch(checkoutApiProvider).tarjetas(),
);

final puntosSaldoProvider = FutureProvider.autoDispose<int>(
  (ref) => ref.watch(checkoutApiProvider).puntosSaldo(),
);
