import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/catalogo/libro.dart';
import 'package:bibliohub/domain/deseos/deseos_service.dart';
import 'package:dio/dio.dart';

/// Lista de deseos en memoria que puede fallar a pedido.
class DeseosApiFalsa extends DeseosApi {
  DeseosApiFalsa({
    Set<String> ids = const {},
    List<Libro> libros = const [],
    this.falla = false,
  }) : ids_ = {...ids},
       _libros = [...libros],
       super(Dio());

  final Set<String> ids_;
  final List<Libro> _libros;
  bool falla;
  final llamadas = <String>[];

  @override
  Future<List<Libro>> listar() async =>
      _libros.where((l) => ids_.contains(l.id)).toList();

  @override
  Future<Set<String>> ids() async => {...ids_};

  @override
  Future<void> agregar(String libroId) async {
    llamadas.add('agregar $libroId');
    if (falla) throw const ApiException('sin conexión');
    ids_.add(libroId);
  }

  @override
  Future<void> quitar(String libroId) async {
    llamadas.add('quitar $libroId');
    if (falla) throw const ApiException('sin conexión');
    ids_.remove(libroId);
  }
}
