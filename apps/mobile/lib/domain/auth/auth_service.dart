import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';

const avisoSoloClientes =
    'Esta app es solo para clientes. Los empleados usan el sistema web.';

class AuthService {
  AuthService(this._dio, this._sesion);

  final Dio _dio;
  final SesionNotifier _sesion;

  /// Teléfono (cliente) o usuario/correo (empleado) + contraseña.
  Future<void> login(String identificador, String password) => _entrar(
    '/auth/login',
    {'identificador': identificador.trim(), 'password': password},
  );

  /// El nombre es obligatorio al registrarse por primera vez con un teléfono nuevo.
  Future<void> registrar({
    required String nombre,
    required String telefono,
    required String password,
  }) => _entrar('/auth/registro-cliente', {
    'nombre': nombre.trim(),
    'telefono': telefono,
    'password': password,
  });

  Future<String> recuperarPassword(String identificador) => _mensaje(
    '/auth/recuperar-password',
    {'identificador': identificador.trim()},
  );

  Future<String> restablecerPassword(String token, String password) => _mensaje(
    '/auth/reset-password',
    {'token': token.trim(), 'password': password},
  );

  /// Cierra la sesión de este dispositivo; si el servidor no responde igual se
  /// borra el token local.
  Future<void> cerrarSesion() async {
    try {
      await _dio.post<void>('/auth/logout');
    } catch (_) {
      // El token local se borra de todos modos.
    }
    await _sesion.cerrar();
  }

  /// Revoca las sesiones de todos los dispositivos (también esta).
  Future<void> cerrarSesionEnTodos() async {
    try {
      await _dio.post<void>('/auth/logout-all');
    } catch (e) {
      throw ApiException.desde(e);
    }
    await _sesion.cerrar();
  }

  Future<void> _entrar(String ruta, Map<String, dynamic> cuerpo) async {
    final Map<String, dynamic> datos;
    try {
      final r = await _dio.post<Map<String, dynamic>>(ruta, data: cuerpo);
      datos = r.data!;
    } catch (e) {
      throw ApiException.desde(e);
    }
    if (datos['tipo'] != 'cliente') {
      // Se revoca la sesión recién abierta: un empleado no debe quedar con token en el teléfono.
      try {
        await _dio.post<void>(
          '/auth/logout',
          options: Options(
            headers: {'Authorization': 'Bearer ${datos['accessToken']}'},
          ),
        );
      } catch (_) {}
      throw const ApiException(avisoSoloClientes);
    }
    await _sesion.iniciar(datos['accessToken'] as String);
  }

  Future<String> _mensaje(String ruta, Map<String, dynamic> cuerpo) async {
    try {
      final r = await _dio.post<Map<String, dynamic>>(ruta, data: cuerpo);
      return (r.data?['message'] as String?) ?? 'Listo.';
    } catch (e) {
      throw ApiException.desde(e);
    }
  }
}

final authServiceProvider = Provider<AuthService>(
  (ref) =>
      AuthService(ref.watch(dioProvider), ref.read(sesionProvider.notifier)),
);
