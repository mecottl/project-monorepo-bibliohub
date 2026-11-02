import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import 'categoria.dart';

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
}

final catalogoServiceProvider = Provider<CatalogoService>(
  (ref) => CatalogoService(ref.watch(dioProvider)),
);

final categoriasProvider = FutureProvider.autoDispose<List<Categoria>>(
  (ref) => ref.watch(catalogoServiceProvider).categorias(),
);
