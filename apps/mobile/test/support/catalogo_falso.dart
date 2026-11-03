import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/domain/catalogo/categoria.dart';
import 'package:bibliohub/domain/catalogo/filtros_catalogo.dart';
import 'package:bibliohub/domain/catalogo/libro.dart';
import 'package:dio/dio.dart';

Libro libroDePrueba(
  int n, {
  int stock = 5,
  String? sinopsis,
  Categoria? categoria = const Categoria(id: 'c1', nombre: 'Misterio'),
}) => Libro(
  id: 'l$n',
  isbn: '97800000000$n',
  titulo: 'Libro $n',
  precioVenta: 100.0 + n,
  stockActual: stock,
  sinopsis: sinopsis,
  categoria: categoria,
  editorial: 'Editorial X',
  autores: const ['Autora Uno'],
);

/// Catálogo en memoria: reparte `libros` en páginas del tamaño pedido y recuerda
/// las peticiones de página.
class CatalogoFalso extends CatalogoService {
  CatalogoFalso({
    this.datos = const [],
    this.categoriasLista = const [Categoria(id: 'c1', nombre: 'Misterio')],
    this.falla,
  }) : super(Dio());

  final List<Libro> datos;
  final List<Categoria> categoriasLista;
  final Object? falla;
  final paginasPedidas = <int>[];
  final filtrosPedidos = <FiltrosCatalogo>[];

  @override
  Future<List<Categoria>> categorias() async => categoriasLista;

  @override
  Future<PaginaLibros> libros(
    FiltrosCatalogo filtros, {
    int pagina = 1,
    int limite = librosPorPagina,
  }) async {
    paginasPedidas.add(pagina);
    filtrosPedidos.add(filtros);
    if (falla != null) throw falla!;
    final desde = (pagina - 1) * limite;
    final trozo = datos.skip(desde).take(limite).toList();
    return PaginaLibros(
      libros: trozo,
      pagina: pagina,
      totalPaginas: datos.isEmpty ? 1 : (datos.length / limite).ceil(),
      total: datos.length,
    );
  }

  @override
  Future<Libro> libro(String id) async =>
      datos.firstWhere((l) => l.id == id, orElse: () => throw falla!);
}
