import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import 'cuenta.dart';

/// Endpoints de "Mi cuenta" (`/cuenta/*`). Direcciones y tarjetas guardadas se leen
/// con los proveedores del checkout; aquí van las operaciones propias de la cuenta.
class CuentaApi {
  CuentaApi(this._dio);

  final Dio _dio;

  Future<Perfil> perfil() async {
    final r = await _llamar(
      () => _dio.get<Map<String, dynamic>>('/cuenta/perfil'),
    );
    return Perfil.fromJson(r.data!);
  }

  /// Solo se envían los campos que cambiaron.
  Future<Perfil> actualizarPerfil({String? nombre, String? email}) async {
    final r = await _llamar(
      () => _dio.patch<Map<String, dynamic>>(
        '/cuenta/perfil',
        data: {'nombre': ?nombre, 'email': ?email},
      ),
    );
    return Perfil.fromJson(r.data!);
  }

  Future<ResumenPuntos> puntos() async {
    final r = await _llamar(
      () => _dio.get<Map<String, dynamic>>('/cuenta/puntos'),
    );
    return ResumenPuntos.fromJson(r.data!);
  }

  /// Cambia la contraseña; el servidor cierra las demás sesiones de la cuenta.
  Future<String> cambiarPassword(String actual, String nueva) async {
    final r = await _llamar(
      () => _dio.patch<Map<String, dynamic>>(
        '/cuenta/password',
        data: {'passwordActual': actual, 'passwordNueva': nueva},
      ),
    );
    return (r.data?['message'] as String?) ?? 'Contraseña actualizada.';
  }

  Future<void> establecerTarjetaPredeterminada(String metodoId) => _llamar(
    () => _dio.patch<Map<String, dynamic>>(
      '/cuenta/tarjetas/$metodoId/predeterminada',
    ),
  );

  Future<void> eliminarTarjeta(String metodoId) => _llamar(
    () => _dio.delete<Map<String, dynamic>>('/cuenta/tarjetas/$metodoId'),
  );

  /// Crea el SetupIntent con el que Stripe guarda una tarjeta nueva.
  Future<String> iniciarGuardadoTarjeta() async {
    final r = await _llamar(
      () => _dio.post<Map<String, dynamic>>('/cuenta/tarjetas/setup'),
    );
    return r.data!['clientSecret'] as String;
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

final cuentaApiProvider = Provider<CuentaApi>(
  (ref) => CuentaApi(ref.watch(dioProvider)),
);

final perfilProvider = FutureProvider.autoDispose<Perfil>(
  (ref) => ref.watch(cuentaApiProvider).perfil(),
);

final resumenPuntosProvider = FutureProvider.autoDispose<ResumenPuntos>(
  (ref) => ref.watch(cuentaApiProvider).puntos(),
);
