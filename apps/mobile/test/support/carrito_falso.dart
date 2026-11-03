import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/carrito/carrito.dart';
import 'package:bibliohub/domain/carrito/carrito_service.dart';
import 'package:dio/dio.dart';

/// Carrito del servidor en memoria. Rechaza lo que supere `stock` por libro, como la API.
class CarritoApiFalso extends CarritoApi {
  CarritoApiFalso({this.stock = const {}, List<ItemCarrito> inicial = const []})
    : _items = [...inicial],
      super(Dio());

  final Map<String, int> stock;
  final List<ItemCarrito> _items;
  final llamadas = <String>[];

  Carrito get _carrito => Carrito([..._items]);

  @override
  Future<Carrito> obtener() async {
    llamadas.add('obtener');
    return _carrito;
  }

  @override
  Future<Carrito> agregar(String libroId, int cantidad) async {
    llamadas.add('agregar $libroId $cantidad');
    final i = _items.indexWhere((x) => x.libroId == libroId);
    final total = (i >= 0 ? _items[i].cantidad : 0) + cantidad;
    final tope = stock[libroId] ?? 99;
    if (total > tope) {
      throw ApiException(
        'Solo hay $tope unidades disponibles',
        statusCode: 400,
      );
    }
    if (i >= 0) {
      _items[i] = _items[i].conCantidad(total);
    } else {
      _items.add(
        ItemCarrito(
          libroId: libroId,
          cantidad: total,
          titulo: 'Libro $libroId',
          precioVenta: 100,
          stockActual: tope,
        ),
      );
    }
    return _carrito;
  }

  @override
  Future<Carrito> actualizar(String libroId, int cantidad) async {
    llamadas.add('actualizar $libroId $cantidad');
    final i = _items.indexWhere((x) => x.libroId == libroId);
    _items[i] = _items[i].conCantidad(cantidad);
    return _carrito;
  }

  @override
  Future<Carrito> quitar(String libroId) async {
    llamadas.add('quitar $libroId');
    _items.removeWhere((x) => x.libroId == libroId);
    return _carrito;
  }

  @override
  Future<Carrito> vaciar() async {
    llamadas.add('vaciar');
    _items.clear();
    return _carrito;
  }
}
