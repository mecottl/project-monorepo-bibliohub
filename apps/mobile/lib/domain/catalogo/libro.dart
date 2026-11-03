import '../../core/config/env.dart';
import 'categoria.dart';

/// Libro del catálogo público. No se lee `precioCosto`: la app del cliente no lo usa.
class Libro {
  const Libro({
    required this.id,
    required this.isbn,
    required this.titulo,
    required this.precioVenta,
    required this.stockActual,
    this.sinopsis,
    this.categoria,
    this.editorial,
    this.autores = const [],
    this.imagenUrl,
  });

  final String id;
  final String isbn;
  final String titulo;
  final double precioVenta;
  final int stockActual;
  final String? sinopsis;
  final Categoria? categoria;
  final String? editorial;
  final List<String> autores;
  final String? imagenUrl;

  bool get disponible => stockActual > 0;

  /// "Autor 1, Autor 2" o `null` si no hay autores.
  String? get autoresTexto => autores.isEmpty ? null : autores.join(', ');

  factory Libro.fromJson(Map<String, dynamic> json) {
    final categoria = json['categoria'];
    final editorial = json['editorial'];
    final autores = json['libroAutores'];
    return Libro(
      id: json['id'] as String,
      isbn: json['isbn'] as String,
      titulo: json['titulo'] as String,
      // La API serializa los decimales de Postgres como texto ("322.36").
      precioVenta: double.parse('${json['precioVenta']}'),
      stockActual: (json['stockActual'] as num).toInt(),
      sinopsis: json['sinopsis'] as String?,
      categoria: categoria is Map<String, dynamic>
          ? Categoria.fromJson(categoria)
          : null,
      editorial: editorial is Map ? editorial['nombre'] as String? : null,
      autores: [
        if (autores is List)
          for (final la in autores)
            if (la is Map && la['autor'] is Map)
              (la['autor'] as Map)['nombre'] as String,
      ],
      imagenUrl: urlImagenLocal(json['imagenUrl'] as String?),
    );
  }
}

/// La API arma `imagenUrl` con el host de la petición (por ejemplo `localhost`),
/// que en un teléfono o emulador no es el servidor. Se reemplaza el origen por el
/// de `API_BASE_URL`.
String? urlImagenLocal(String? url, {String? apiBaseUrl}) {
  if (url == null || url.isEmpty) return null;
  final imagen = Uri.tryParse(url);
  final api = Uri.tryParse(apiBaseUrl ?? Env.apiBaseUrl);
  if (imagen == null || api == null || !imagen.hasAuthority) return url;
  return imagen
      .replace(
        scheme: api.scheme,
        host: api.host,
        port: api.hasPort ? api.port : null,
      )
      .toString();
}

class PaginaLibros {
  const PaginaLibros({
    required this.libros,
    required this.pagina,
    required this.totalPaginas,
    required this.total,
  });

  final List<Libro> libros;
  final int pagina;
  final int totalPaginas;
  final int total;

  bool get hayMas => pagina < totalPaginas;

  factory PaginaLibros.fromJson(Map<String, dynamic> json) => PaginaLibros(
    libros: (json['data'] as List)
        .cast<Map<String, dynamic>>()
        .map(Libro.fromJson)
        .toList(),
    pagina: (json['page'] as num).toInt(),
    totalPaginas: (json['totalPages'] as num).toInt(),
    total: (json['total'] as num).toInt(),
  );
}
