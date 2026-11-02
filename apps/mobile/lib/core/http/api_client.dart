import 'package:dio/dio.dart';

import '../auth/token_storage.dart';
import 'api_exception.dart';

/// Cliente HTTP de la API de BiblioHub: agrega el token a cada petición, cierra
/// la sesión si el servidor responde 401 y deja todos los errores como [ApiException].
Dio crearDio({
  required String baseUrl,
  required TokenStorage tokens,
  void Function()? alExpirarSesion,
  HttpClientAdapter? adaptador,
}) {
  final dio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 20),
      headers: {'Accept': 'application/json'},
    ),
  );
  if (adaptador != null) dio.httpClientAdapter = adaptador;

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (opciones, siguiente) async {
        final token = await tokens.leer();
        if (token != null) opciones.headers['Authorization'] = 'Bearer $token';
        siguiente.next(opciones);
      },
      onError: (error, siguiente) async {
        // Un 401 con token enviado = sesión vencida o revocada; sin token (p. ej.
        // credenciales incorrectas en el login) es un error normal.
        final habiaToken = error.requestOptions.headers.containsKey(
          'Authorization',
        );
        if (error.response?.statusCode == 401 && habiaToken) {
          await tokens.borrar();
          alExpirarSesion?.call();
        }
        siguiente.next(error.copyWith(error: ApiException.desde(error)));
      },
    ),
  );
  return dio;
}
