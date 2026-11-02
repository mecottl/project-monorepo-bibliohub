import 'package:dio/dio.dart';

/// Error de la API ya listo para mostrarse al usuario.
class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  /// Convierte cualquier error de Dio (o desconocido) en un mensaje en español.
  /// NestJS responde `{ message: string | string[] }`.
  factory ApiException.desde(Object error) {
    if (error is ApiException) return error;
    if (error is DioException) {
      if (error.error is ApiException) return error.error! as ApiException;
      final codigo = error.response?.statusCode;
      final datos = error.response?.data;
      if (datos is Map && datos['message'] != null) {
        final mensaje = datos['message'];
        return ApiException(
          mensaje is List ? mensaje.join('\n') : '$mensaje',
          statusCode: codigo,
        );
      }
      if (codigo == null) {
        return const ApiException(
          'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
        );
      }
      return ApiException(
        'Ocurrió un error inesperado (código $codigo). Inténtalo de nuevo.',
        statusCode: codigo,
      );
    }
    return const ApiException(
      'Ocurrió un error inesperado. Inténtalo de nuevo.',
    );
  }

  @override
  String toString() => message;
}
