import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import 'catalogo_service.dart';
import 'filtros_catalogo.dart';
import 'libro.dart';

/// Libros acumulados de un catálogo con scroll infinito.
class CatalogoPaginado {
  const CatalogoPaginado({
    required this.libros,
    required this.pagina,
    required this.totalPaginas,
    required this.total,
    this.cargandoMas = false,
    this.errorAlCargarMas,
  });

  final List<Libro> libros;
  final int pagina;
  final int totalPaginas;
  final int total;
  final bool cargandoMas;
  final String? errorAlCargarMas;

  bool get hayMas => pagina < totalPaginas;

  CatalogoPaginado copyWith({
    List<Libro>? libros,
    int? pagina,
    int? totalPaginas,
    int? total,
    bool? cargandoMas,
    String? Function()? errorAlCargarMas,
  }) => CatalogoPaginado(
    libros: libros ?? this.libros,
    pagina: pagina ?? this.pagina,
    totalPaginas: totalPaginas ?? this.totalPaginas,
    total: total ?? this.total,
    cargandoMas: cargandoMas ?? this.cargandoMas,
    errorAlCargarMas: errorAlCargarMas != null
        ? errorAlCargarMas()
        : this.errorAlCargarMas,
  );
}

class LibrosPaginados extends AsyncNotifier<CatalogoPaginado> {
  LibrosPaginados(this.filtros);

  final FiltrosCatalogo filtros;

  @override
  Future<CatalogoPaginado> build() async {
    final primera = await ref.watch(catalogoServiceProvider).libros(filtros);
    return CatalogoPaginado(
      libros: primera.libros,
      pagina: primera.pagina,
      totalPaginas: primera.totalPaginas,
      total: primera.total,
    );
  }

  /// Pide la página siguiente; ignora la llamada si ya hay una en curso o no hay más.
  /// Un error se deja en el estado para ofrecer "Reintentar" sin perder lo ya cargado.
  Future<void> cargarMas() async {
    final actual = state.value;
    if (actual == null || actual.cargandoMas || !actual.hayMas) return;
    state = AsyncData(
      actual.copyWith(cargandoMas: true, errorAlCargarMas: () => null),
    );
    try {
      final siguiente = await ref
          .read(catalogoServiceProvider)
          .libros(filtros, pagina: actual.pagina + 1);
      state = AsyncData(
        actual.copyWith(
          libros: [...actual.libros, ...siguiente.libros],
          pagina: siguiente.pagina,
          totalPaginas: siguiente.totalPaginas,
          total: siguiente.total,
          cargandoMas: false,
        ),
      );
    } catch (e) {
      state = AsyncData(
        actual.copyWith(
          cargandoMas: false,
          errorAlCargarMas: () => ApiException.desde(e).message,
        ),
      );
    }
  }
}

final librosPaginadosProvider = AsyncNotifierProvider.autoDispose
    .family<LibrosPaginados, CatalogoPaginado, FiltrosCatalogo>(
      LibrosPaginados.new,
    );
