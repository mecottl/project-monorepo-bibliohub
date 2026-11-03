import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import 'carrito.dart';

/// Carrito del servidor (`/carrito`, solo clientes con sesión).
class CarritoApi {
  CarritoApi(this._dio);

  final Dio _dio;

  Future<Carrito> obtener() => _llamar(() => _dio.get('/carrito'));

  Future<Carrito> agregar(String libroId, int cantidad) => _llamar(
    () => _dio.post(
      '/carrito/items',
      data: {'libroId': libroId, 'cantidad': cantidad},
    ),
  );

  /// `cantidad` es la cantidad final, no un incremento.
  Future<Carrito> actualizar(String libroId, int cantidad) => _llamar(
    () => _dio.patch('/carrito/items/$libroId', data: {'cantidad': cantidad}),
  );

  Future<Carrito> quitar(String libroId) =>
      _llamar(() => _dio.delete('/carrito/items/$libroId'));

  Future<Carrito> vaciar() => _llamar(() => _dio.delete('/carrito'));

  Future<Carrito> _llamar(Future<Response<dynamic>> Function() peticion) async {
    try {
      final r = await peticion();
      return Carrito.deApi(r.data as Map<String, dynamic>);
    } catch (e) {
      throw ApiException.desde(e);
    }
  }
}

/// Carrito del visitante, guardado en el teléfono hasta que inicie sesión.
class CarritoLocal {
  static const _clave = 'carrito-invitado';

  Future<List<ItemCarrito>> leer() async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final datos = jsonDecode(prefs.getString(_clave) ?? '[]');
      return [
        if (datos is List)
          for (final i in datos) ItemCarrito.deLocal(i as Map<String, dynamic>),
      ];
    } catch (_) {
      // Datos dañados: se parte de un carrito vacío.
      return [];
    }
  }

  Future<void> guardar(List<ItemCarrito> items) async {
    final prefs = await SharedPreferences.getInstance();
    if (items.isEmpty) {
      await prefs.remove(_clave);
    } else {
      await prefs.setString(
        _clave,
        jsonEncode([for (final i in items) i.aLocal()]),
      );
    }
  }
}

final carritoApiProvider = Provider<CarritoApi>(
  (ref) => CarritoApi(ref.watch(dioProvider)),
);

final carritoLocalProvider = Provider<CarritoLocal>((ref) => CarritoLocal());
