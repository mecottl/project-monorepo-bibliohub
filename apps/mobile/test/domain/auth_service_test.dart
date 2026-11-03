import 'dart:convert';
import 'dart:typed_data';

import 'package:bibliohub/core/auth/sesion_provider.dart';
import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/http/api_client.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/validation/contrasena.dart';
import 'package:bibliohub/domain/auth/auth_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

class _Tokens implements TokenStorage {
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

/// Responde según la ruta y recuerda las peticiones hechas.
class _Adaptador implements HttpClientAdapter {
  _Adaptador(this.respuestas);
  final Map<String, (int, Object)> respuestas;
  final rutas = <String>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    rutas.add(options.path);
    final (estado, cuerpo) = respuestas[options.path] ?? (200, const {});
    return ResponseBody.fromString(
      jsonEncode(cuerpo),
      estado,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late _Tokens tokens;
  late ProviderContainer contenedor;

  AuthService servicio(_Adaptador adaptador) {
    tokens = _Tokens();
    contenedor = ProviderContainer(
      overrides: [
        tokenStorageProvider.overrideWithValue(tokens),
        dioProvider.overrideWith(
          (ref) => crearDio(
            baseUrl: 'http://prueba',
            tokens: tokens,
            adaptador: adaptador,
          ),
        ),
      ],
    );
    addTearDown(contenedor.dispose);
    return contenedor.read(authServiceProvider);
  }

  test('login de cliente guarda el token y abre la sesión', () async {
    final s = servicio(
      _Adaptador({
        '/auth/login': (200, {'accessToken': 'abc', 'tipo': 'cliente'}),
      }),
    );
    await s.login('5512345678', 'secreta123');
    expect(tokens.token, 'abc');
    expect(contenedor.read(sesionProvider), isTrue);
  });

  test('un empleado no abre sesión, se revoca su token y se avisa', () async {
    final adaptador = _Adaptador({
      '/auth/login': (200, {'accessToken': 'emp', 'tipo': 'empleado'}),
    });
    final s = servicio(adaptador);
    await expectLater(
      s.login('admin', 'secreta123'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          avisoSoloClientes,
        ),
      ),
    );
    expect(tokens.token, isNull);
    expect(contenedor.read(sesionProvider), isFalse);
    expect(adaptador.rutas, contains('/auth/logout'));
  });

  test('credenciales incorrectas muestran el mensaje de la API', () async {
    final s = servicio(
      _Adaptador({
        '/auth/login': (401, {'message': 'Credenciales inválidas'}),
      }),
    );
    await expectLater(
      s.login('5512345678', 'mala'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          'Credenciales inválidas',
        ),
      ),
    );
    expect(contenedor.read(sesionProvider), isFalse);
  });

  test('cerrar sesión borra el token aunque el servidor falle', () async {
    final s = servicio(_Adaptador({'/auth/logout': (500, {})}));
    await tokens.guardar('abc');
    await s.cerrarSesion();
    expect(tokens.token, isNull);
  });

  test('contraseña: mismas reglas que la web y el backend', () {
    expect(validarContrasenaNueva('corta'), isNotNull);
    expect(validarContrasenaNueva('password123'), isNotNull);
    expect(validarContrasenaNueva('aaaaaaaaa'), isNotNull);
    expect(validarContrasenaNueva('12345678'), isNotNull);
    expect(validarContrasenaNueva('Lectura#2026'), isNull);
  });

  test('teléfono de 10 dígitos', () {
    expect(validarTelefono('551234567'), isNotNull);
    expect(validarTelefono('55123456789'), isNotNull);
    expect(validarTelefono('5512345678'), isNull);
  });
}
