import 'package:bibliohub/domain/catalogo/filtros_catalogo.dart';
import 'package:bibliohub/domain/catalogo/libro.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Libro.fromJson lee la respuesta real de la API', () {
    final libro = Libro.fromJson({
      'id': 'a1',
      'isbn': '9789878317700',
      'titulo': 'El Misterio de los ABC',
      'precioVenta': '322.36',
      'precioCosto': '193.42',
      'stockActual': 14,
      'sinopsis': null,
      'editorial': {'id': 'e1', 'nombre': 'Penguin Random House'},
      'categoria': {'id': 'c1', 'nombre': 'Misterio'},
      'libroAutores': [
        {
          'rol': 'autor',
          'autor': {'id': 'x', 'nombre': 'Agatha Christie'},
        },
        {
          'rol': 'coautor',
          'autor': {'id': 'y', 'nombre': 'Otro Autor'},
        },
      ],
      'imagenUrl': 'http://localhost:2077/uploads/portadas/a.jpg',
    });
    expect(libro.precioVenta, 322.36);
    expect(libro.disponible, isTrue);
    expect(libro.autoresTexto, 'Agatha Christie, Otro Autor');
    expect(libro.editorial, 'Penguin Random House');
    expect(libro.categoria!.nombre, 'Misterio');
    expect(libro.sinopsis, isNull);
  });

  test(
    'un libro sin existencias no está disponible y sin autores no hay texto',
    () {
      final libro = Libro.fromJson({
        'id': 'a2',
        'isbn': '1',
        'titulo': 'T',
        'precioVenta': 10,
        'stockActual': 0,
      });
      expect(libro.disponible, isFalse);
      expect(libro.autoresTexto, isNull);
      expect(libro.imagenUrl, isNull);
    },
  );

  test('la URL de la portada se reescribe al host de la API', () {
    const api = 'http://10.0.2.2:2077/api';
    expect(
      urlImagenLocal(
        'http://localhost:2077/uploads/portadas/a.jpg',
        apiBaseUrl: api,
      ),
      'http://10.0.2.2:2077/uploads/portadas/a.jpg',
    );
    expect(
      urlImagenLocal(
        'https://cdn.ejemplo.com/uploads/a.jpg',
        apiBaseUrl: 'https://api.ejemplo.com/api',
      ),
      'https://api.ejemplo.com/uploads/a.jpg',
    );
    expect(urlImagenLocal(null, apiBaseUrl: api), isNull);
    expect(urlImagenLocal('', apiBaseUrl: api), isNull);
  });

  test('los filtros se traducen a los parámetros de la API', () {
    const filtros = FiltrosCatalogo(
      busqueda: '  borges ',
      categoriaId: 'c1',
      orden: OrdenCatalogo.precioDesc,
      precioMin: 50,
      soloDisponibles: true,
    );
    expect(filtros.aQuery(pagina: 2, limite: 12), {
      'titulo': 'borges',
      'categoriaId': 'c1',
      'precioMin': 50.0,
      'disponibles': true,
      'orden': 'precioVenta',
      'direccion': 'DESC',
      'page': 2,
      'limit': 12,
    });
    expect(filtros.activos, 3);
  });

  test('sin filtros solo viaja orden y paginación', () {
    expect(const FiltrosCatalogo().aQuery(pagina: 1, limite: 12), {
      'orden': 'createdAt',
      'direccion': 'DESC',
      'page': 1,
      'limit': 12,
    });
  });

  test('los filtros iguales son iguales (clave del provider)', () {
    expect(
      const FiltrosCatalogo(categoriaId: 'c1'),
      const FiltrosCatalogo(categoriaId: 'c1'),
    );
    expect(
      const FiltrosCatalogo(categoriaId: 'c1').hashCode,
      const FiltrosCatalogo(categoriaId: 'c1').hashCode,
    );
    expect(
      const FiltrosCatalogo(categoriaId: 'c1') == const FiltrosCatalogo(),
      isFalse,
    );
  });
}
