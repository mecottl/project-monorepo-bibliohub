import 'dart:convert';
import 'dart:typed_data';

import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/http/api_client.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

class _TokensEnMemoria implements TokenStorage {
  _TokensEnMemoria([this.token]);
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

/// Responde con un estado y cuerpo fijos y recuerda la última petición.
class _Adaptador implements HttpClientAdapter {
  _Adaptador(this.estado, [this.cuerpo = const {}]);
  final int estado;
  final Object cuerpo;
  RequestOptions? ultima;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    ultima = options;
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
  test('agrega el token a cada petición', () async {
    final adaptador = _Adaptador(200, <String>[]);
    final dio = crearDio(
      baseUrl: 'http://api.test',
      tokens: _TokensEnMemoria('abc'),
      adaptador: adaptador,
    );
    await dio.get<dynamic>('/catalogo/categorias');
    expect(adaptador.ultima!.headers['Authorization'], 'Bearer abc');
  });

  test('sin sesión no manda Authorization', () async {
    final adaptador = _Adaptador(200, <String>[]);
    final dio = crearDio(
      baseUrl: 'http://api.test',
      tokens: _TokensEnMemoria(),
      adaptador: adaptador,
    );
    await dio.get<dynamic>('/catalogo/categorias');
    expect(adaptador.ultima!.headers.containsKey('Authorization'), isFalse);
  });

  test('un 401 con token cierra la sesión', () async {
    final tokens = _TokensEnMemoria('abc');
    var expirada = false;
    final dio = crearDio(
      baseUrl: 'http://api.test',
      tokens: tokens,
      alExpirarSesion: () => expirada = true,
      adaptador: _Adaptador(401, {'message': 'Unauthorized'}),
    );
    await expectLater(
      dio.get<dynamic>('/cuenta/perfil'),
      throwsA(isA<DioException>()),
    );
    expect(tokens.token, isNull);
    expect(expirada, isTrue);
  });

  test('un 401 sin token (credenciales incorrectas) no cierra nada', () async {
    var expirada = false;
    final dio = crearDio(
      baseUrl: 'http://api.test',
      tokens: _TokensEnMemoria(),
      alExpirarSesion: () => expirada = true,
      adaptador: _Adaptador(401, {'message': 'Credenciales inválidas'}),
    );
    await expectLater(
      dio.post<dynamic>('/auth/login'),
      throwsA(isA<DioException>()),
    );
    expect(expirada, isFalse);
  });

  test(
    'los errores de NestJS quedan como ApiException con su mensaje',
    () async {
      final dio = crearDio(
        baseUrl: 'http://api.test',
        tokens: _TokensEnMemoria(),
        adaptador: _Adaptador(400, {
          'message': [
            'El teléfono debe contener solo dígitos',
            'Falta la contraseña',
          ],
        }),
      );
      try {
        await dio.post<dynamic>('/auth/login');
        fail('debía fallar');
      } on DioException catch (e) {
        final error = ApiException.desde(e);
        expect(error.statusCode, 400);
        expect(
          error.message,
          contains('El teléfono debe contener solo dígitos'),
        );
        expect(error.message, contains('Falta la contraseña'));
      }
    },
  );

  test('sin respuesta del servidor el mensaje habla de la conexión', () {
    final error = ApiException.desde(
      DioException(
        requestOptions: RequestOptions(path: '/x'),
        type: DioExceptionType.connectionError,
      ),
    );
    expect(error.message, contains('conectar'));
  });
}
