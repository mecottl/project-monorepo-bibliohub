import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import '../catalogo/libro.dart';

/// Lista de deseos del cliente (`/lista-deseos`).
class DeseosApi {
  DeseosApi(this._dio);

  final Dio _dio;

  Future<List<Libro>> listar() async {
    final r = await _llamar(() => _dio.get<List<dynamic>>('/lista-deseos'));
    return [for (final l in r.data!) Libro.fromJson(l as Map<String, dynamic>)];
  }

  /// Solo los ids, para pintar los corazones sin traer los libros.
  Future<Set<String>> ids() async {
    final r = await _llamar(() => _dio.get<List<dynamic>>('/lista-deseos/ids'));
    return {for (final id in r.data!) id as String};
  }

  Future<void> agregar(String libroId) =>
      _llamar(() => _dio.post<Map<String, dynamic>>('/lista-deseos/$libroId'));

  Future<void> quitar(String libroId) => _llamar(
    () => _dio.delete<Map<String, dynamic>>('/lista-deseos/$libroId'),
  );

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

final deseosApiProvider = Provider<DeseosApi>(
  (ref) => DeseosApi(ref.watch(dioProvider)),
);

/// Libros que el cliente guardó, para la pantalla de la lista.
final deseosListaProvider = FutureProvider.autoDispose<List<Libro>>(
  (ref) => ref.watch(deseosApiProvider).listar(),
);

/// Ids de los libros en la lista de deseos (vacío si no hay sesión). El corazón de
/// cada libro lo lee de aquí.
class DeseosNotifier extends AsyncNotifier<Set<String>> {
  @override
  Future<Set<String>> build() async {
    if (!ref.watch(sesionProvider)) return const {};
    return ref.watch(deseosApiProvider).ids();
  }

  /// Agrega el libro si no estaba y lo quita si estaba. Devuelve `true` si quedó guardado.
  Future<bool> alternar(String libroId) async {
    // Espera a que carguen los ids: sin ellos no se sabe si estaba guardado.
    final actuales = await future;
    return fijar(libroId, !actuales.contains(libroId));
  }

  /// Deja el libro guardado (`true`) o fuera de la lista (`false`). El corazón cambia al
  /// instante y, si el servidor falla, vuelve a como estaba y se lanza [ApiException].
  Future<bool> fijar(String libroId, bool guardado) async {
    final antes = await future;
    state = AsyncData(
      guardado ? {...antes, libroId} : ({...antes}..remove(libroId)),
    );
    try {
      final api = ref.read(deseosApiProvider);
      if (guardado) {
        await api.agregar(libroId);
      } else {
        await api.quitar(libroId);
      }
    } catch (e) {
      state = AsyncData(antes);
      throw ApiException.desde(e);
    }
    ref.invalidate(deseosListaProvider);
    return guardado;
  }
}

final deseosProvider = AsyncNotifierProvider<DeseosNotifier, Set<String>>(
  DeseosNotifier.new,
);
