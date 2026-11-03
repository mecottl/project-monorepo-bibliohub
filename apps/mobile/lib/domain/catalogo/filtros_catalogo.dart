import 'package:flutter/foundation.dart';

/// Orden del catálogo (mismas opciones que la tienda web).
enum OrdenCatalogo {
  novedades('Novedades', 'createdAt', 'DESC'),
  precioAsc('Precio: menor a mayor', 'precioVenta', 'ASC'),
  precioDesc('Precio: mayor a menor', 'precioVenta', 'DESC'),
  titulo('Título (A–Z)', 'titulo', 'ASC');

  const OrdenCatalogo(this.texto, this.campo, this.direccion);

  final String texto;
  final String campo;
  final String direccion;
}

/// Búsqueda y filtros del catálogo. Es inmutable y comparable: sirve de clave
/// del provider paginado.
@immutable
class FiltrosCatalogo {
  const FiltrosCatalogo({
    this.busqueda = '',
    this.categoriaId,
    this.orden = OrdenCatalogo.novedades,
    this.precioMin,
    this.precioMax,
    this.soloDisponibles = false,
  });

  final String busqueda;
  final String? categoriaId;
  final OrdenCatalogo orden;
  final double? precioMin;
  final double? precioMax;
  final bool soloDisponibles;

  /// Cuántos filtros (sin contar búsqueda ni categoría) hay activos; para la insignia del botón.
  int get activos =>
      (orden != OrdenCatalogo.novedades ? 1 : 0) +
      (precioMin != null ? 1 : 0) +
      (precioMax != null ? 1 : 0) +
      (soloDisponibles ? 1 : 0);

  FiltrosCatalogo copyWith({
    String? busqueda,
    String? Function()? categoriaId,
    OrdenCatalogo? orden,
    double? Function()? precioMin,
    double? Function()? precioMax,
    bool? soloDisponibles,
  }) => FiltrosCatalogo(
    busqueda: busqueda ?? this.busqueda,
    categoriaId: categoriaId != null ? categoriaId() : this.categoriaId,
    orden: orden ?? this.orden,
    precioMin: precioMin != null ? precioMin() : this.precioMin,
    precioMax: precioMax != null ? precioMax() : this.precioMax,
    soloDisponibles: soloDisponibles ?? this.soloDisponibles,
  );

  /// Parámetros de `GET /catalogo/libros`. La búsqueda general (`titulo`) ya
  /// coincide por título, ISBN y autor.
  Map<String, dynamic> aQuery({required int pagina, required int limite}) => {
    if (busqueda.trim().isNotEmpty) 'titulo': busqueda.trim(),
    'categoriaId': ?categoriaId,
    'precioMin': ?precioMin,
    'precioMax': ?precioMax,
    if (soloDisponibles) 'disponibles': true,
    'orden': orden.campo,
    'direccion': orden.direccion,
    'page': pagina,
    'limit': limite,
  };

  @override
  bool operator ==(Object other) =>
      other is FiltrosCatalogo &&
      other.busqueda == busqueda &&
      other.categoriaId == categoriaId &&
      other.orden == orden &&
      other.precioMin == precioMin &&
      other.precioMax == precioMax &&
      other.soloDisponibles == soloDisponibles;

  @override
  int get hashCode => Object.hash(
    busqueda,
    categoriaId,
    orden,
    precioMin,
    precioMax,
    soloDisponibles,
  );
}
