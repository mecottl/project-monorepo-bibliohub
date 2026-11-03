import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import '../catalogo/libro.dart';
import 'carrito.dart';
import 'carrito_service.dart';

/// Carrito con dos modos: cliente con sesión (en el servidor) y visitante (en el
/// teléfono). Al iniciar sesión o registrarse, lo que el visitante juntó se suma al
/// carrito del servidor. Agregar al carrito nunca exige sesión.
///
/// Las operaciones lanzan [ApiException] si fallan (p. ej. sin stock) y dejan el
/// carrito como estaba.
class CarritoNotifier extends AsyncNotifier<Carrito> {
  bool get _conSesion => ref.read(sesionProvider);
  CarritoApi get _api => ref.read(carritoApiProvider);
  CarritoLocal get _local => ref.read(carritoLocalProvider);

  @override
  Future<Carrito> build() async {
    final conSesion = ref.watch(sesionProvider);
    if (!conSesion) return Carrito(await _local.leer());

    final delVisitante = await _local.leer();
    if (delVisitante.isNotEmpty) {
      // Lo que ya no alcance por stock lo rechaza el servidor y se descarta en silencio.
      for (final item in delVisitante) {
        try {
          await _api.agregar(item.libroId, item.cantidad);
        } on ApiException {
          continue;
        }
      }
      await _local.guardar(const []);
    }
    return _api.obtener();
  }

  Carrito get _actual => state.value ?? Carrito.vacio;

  /// Suma `cantidad` unidades de `libro`.
  Future<void> agregar(Libro libro, {int cantidad = 1}) async {
    if (_conSesion) {
      state = AsyncData(await _api.agregar(libro.id, cantidad));
      return;
    }
    final items = [..._actual.items];
    final i = items.indexWhere((x) => x.libroId == libro.id);
    final enCarrito = i >= 0 ? items[i].cantidad : 0;
    _validarStock(libro.titulo, libro.stockActual, enCarrito + cantidad);
    if (i >= 0) {
      items[i] = items[i].conCantidad(enCarrito + cantidad);
    } else {
      items.add(ItemCarrito.deLibro(libro, cantidad));
    }
    await _guardarLocal(items);
  }

  /// Fija la cantidad final de un libro; 0 lo quita.
  Future<void> cambiarCantidad(String libroId, int cantidad) async {
    if (cantidad <= 0) return quitar(libroId);
    if (_conSesion) {
      state = AsyncData(await _api.actualizar(libroId, cantidad));
      return;
    }
    final items = [..._actual.items];
    final i = items.indexWhere((x) => x.libroId == libroId);
    if (i < 0) return;
    _validarStock(items[i].titulo, items[i].stockActual, cantidad);
    items[i] = items[i].conCantidad(cantidad);
    await _guardarLocal(items);
  }

  Future<void> quitar(String libroId) async {
    if (_conSesion) {
      state = AsyncData(await _api.quitar(libroId));
      return;
    }
    await _guardarLocal([
      for (final i in _actual.items)
        if (i.libroId != libroId) i,
    ]);
  }

  Future<void> vaciar() async {
    if (_conSesion) {
      state = AsyncData(await _api.vaciar());
      return;
    }
    await _guardarLocal(const []);
  }

  void _validarStock(String titulo, int stock, int pedido) {
    if (pedido > stock) {
      throw ApiException('Solo hay $stock unidades disponibles de "$titulo"');
    }
  }

  Future<void> _guardarLocal(List<ItemCarrito> items) async {
    await _local.guardar(items);
    state = AsyncData(Carrito(items));
  }
}

final carritoProvider = AsyncNotifierProvider<CarritoNotifier, Carrito>(
  CarritoNotifier.new,
);

/// Unidades en el carrito, para la insignia de la barra inferior.
final cantidadEnCarritoProvider = Provider<int>(
  (ref) => ref.watch(carritoProvider).value?.totalItems ?? 0,
);
