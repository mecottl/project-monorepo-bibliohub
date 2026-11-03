import '../catalogo/libro.dart';

/// Una línea del carrito. Lleva los datos del libro necesarios para mostrarla sin
/// volver a consultar el catálogo (también cuando el carrito es local).
class ItemCarrito {
  const ItemCarrito({
    required this.libroId,
    required this.cantidad,
    required this.titulo,
    required this.precioVenta,
    required this.stockActual,
    this.imagenUrl,
  });

  final String libroId;
  final int cantidad;
  final String titulo;
  final double precioVenta;
  final int stockActual;
  final String? imagenUrl;

  double get subtotal => precioVenta * cantidad;

  /// `true` si ya no se pueden agregar más unidades de este libro.
  bool get enElTope => cantidad >= stockActual;

  ItemCarrito conCantidad(int cantidad) => ItemCarrito(
    libroId: libroId,
    cantidad: cantidad,
    titulo: titulo,
    precioVenta: precioVenta,
    stockActual: stockActual,
    imagenUrl: imagenUrl,
  );

  factory ItemCarrito.deLibro(Libro libro, int cantidad) => ItemCarrito(
    libroId: libro.id,
    cantidad: cantidad,
    titulo: libro.titulo,
    precioVenta: libro.precioVenta,
    stockActual: libro.stockActual,
    imagenUrl: libro.imagenUrl,
  );

  /// Formato de `GET /carrito` (`{ libroId, cantidad, libro: {...} }`).
  factory ItemCarrito.deApi(Map<String, dynamic> json) {
    final libro = json['libro'] as Map<String, dynamic>;
    return ItemCarrito(
      libroId: json['libroId'] as String,
      cantidad: (json['cantidad'] as num).toInt(),
      titulo: libro['titulo'] as String,
      precioVenta: double.parse('${libro['precioVenta']}'),
      stockActual: (libro['stockActual'] as num).toInt(),
      imagenUrl: urlImagenLocal(libro['imagenUrl'] as String?),
    );
  }

  /// Formato del carrito guardado en el teléfono.
  factory ItemCarrito.deLocal(Map<String, dynamic> json) => ItemCarrito(
    libroId: json['libroId'] as String,
    cantidad: (json['cantidad'] as num).toInt(),
    titulo: json['titulo'] as String,
    precioVenta: (json['precioVenta'] as num).toDouble(),
    stockActual: (json['stockActual'] as num).toInt(),
    imagenUrl: json['imagenUrl'] as String?,
  );

  Map<String, dynamic> aLocal() => {
    'libroId': libroId,
    'cantidad': cantidad,
    'titulo': titulo,
    'precioVenta': precioVenta,
    'stockActual': stockActual,
    'imagenUrl': imagenUrl,
  };
}

class Carrito {
  const Carrito(this.items);

  static const vacio = Carrito([]);

  final List<ItemCarrito> items;

  bool get estaVacio => items.isEmpty;
  int get totalItems => items.fold(0, (n, i) => n + i.cantidad);
  double get subtotal => items.fold(0, (n, i) => n + i.subtotal);

  factory Carrito.deApi(Map<String, dynamic> json) => Carrito([
    for (final i in json['items'] as List)
      ItemCarrito.deApi(i as Map<String, dynamic>),
  ]);
}
