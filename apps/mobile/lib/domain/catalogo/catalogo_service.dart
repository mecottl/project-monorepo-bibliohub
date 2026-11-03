import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import 'categoria.dart';
import 'filtros_catalogo.dart';
import 'libro.dart';

const librosPorPagina = 12;

class CatalogoService {
  CatalogoService(this._dio);

  final Dio _dio;

  Future<List<Categoria>> categorias() async {
    try {
      final respuesta = await _dio.get<List<dynamic>>('/catalogo/categorias');
      return respuesta.data!
          .cast<Map<String, dynamic>>()
          .map(Categoria.fromJson)
          .toList();
    } catch (e) {
      throw ApiException.desde(e);
    }
  }

  Future<PaginaLibros> libros(
    FiltrosCatalogo filtros, {
    int pagina = 1,
    int limite = librosPorPagina,
  }) async {
    try {
      final respuesta = await _dio.get<Map<String, dynamic>>(
        '/catalogo/libros',
        queryParameters: filtros.aQuery(pagina: pagina, limite: limite),
      );
      return PaginaLibros.fromJson(respuesta.data!);
    } catch (e) {
      throw ApiException.desde(e);
    }
  }

  Future<Libro> libro(String id) async {
    try {
      final respuesta = await _dio.get<Map<String, dynamic>>(
        '/catalogo/libros/$id',
      );
      return Libro.fromJson(respuesta.data!);
    } catch (e) {
      throw ApiException.desde(e);
    }
  }
}

final catalogoServiceProvider = Provider<CatalogoService>(
  (ref) => CatalogoService(ref.watch(dioProvider)),
);

final categoriasProvider = FutureProvider.autoDispose<List<Categoria>>(
  (ref) => ref.watch(catalogoServiceProvider).categorias(),
);

/// Los primeros libros del catálogo, para la portada (la web hace lo mismo hasta
/// que haya ventas para ordenar por más vendidos).
final destacadosProvider = FutureProvider.autoDispose<List<Libro>>((ref) async {
  final pagina = await ref
      .watch(catalogoServiceProvider)
      .libros(const FiltrosCatalogo(), limite: 8);
  return pagina.libros;
});

final libroProvider = FutureProvider.autoDispose.family<Libro, String>(
  (ref, id) => ref.watch(catalogoServiceProvider).libro(id),
);

/// Otros libros de la misma categoría, como en la ficha web.
final sugeridosProvider = FutureProvider.autoDispose.family<List<Libro>, Libro>(
  (ref, libro) async {
    final categoriaId = libro.categoria?.id;
    if (categoriaId == null) return const [];
    final pagina = await ref
        .watch(catalogoServiceProvider)
        .libros(FiltrosCatalogo(categoriaId: categoriaId), limite: 5);
    return pagina.libros.where((l) => l.id != libro.id).take(4).toList();
  },
);
