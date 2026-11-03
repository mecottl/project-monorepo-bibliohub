import 'package:bibliohub/core/auth/sesion_provider.dart';
import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/carrito/carrito.dart';
import 'package:bibliohub/domain/carrito/carrito_provider.dart';
import 'package:bibliohub/domain/carrito/carrito_service.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/carrito_falso.dart';
import '../support/catalogo_falso.dart';

class _Tokens implements TokenStorage {
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

ProviderContainer _contenedor(CarritoApiFalso api) {
  final c = ProviderContainer(
    overrides: [
      carritoApiProvider.overrideWithValue(api),
      tokenStorageProvider.overrideWithValue(_Tokens()),
    ],
  );
  addTearDown(c.dispose);
  return c;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('visitante (carrito en el teléfono)', () {
    test('agregar suma, calcula subtotal y persiste', () async {
      final c = _contenedor(CarritoApiFalso());
      await c.read(carritoProvider.future);
      final n = c.read(carritoProvider.notifier);

      await n.agregar(libroDePrueba(1));
      await n.agregar(libroDePrueba(1), cantidad: 2);
      await n.agregar(libroDePrueba(2));

      final carrito = c.read(carritoProvider).value!;
      expect(carrito.totalItems, 4);
      expect(carrito.subtotal, 3 * 101 + 102);
      expect(c.read(cantidadEnCarritoProvider), 4);

      // Sobrevive a cerrar la app: un contenedor nuevo lo recupera del teléfono.
      final otro = _contenedor(CarritoApiFalso());
      final recuperado = await otro.read(carritoProvider.future);
      expect(recuperado.items.map((i) => '${i.libroId}x${i.cantidad}'), [
        'l1x3',
        'l2x1',
      ]);
    });

    test('no deja pasar del stock y conserva el carrito', () async {
      final c = _contenedor(CarritoApiFalso());
      await c.read(carritoProvider.future);
      final n = c.read(carritoProvider.notifier);
      await n.agregar(libroDePrueba(1, stock: 2), cantidad: 2);

      await expectLater(
        n.agregar(libroDePrueba(1, stock: 2)),
        throwsA(
          isA<ApiException>().having(
            (e) => e.message,
            'message',
            contains('Solo hay 2 unidades'),
          ),
        ),
      );
      expect(c.read(carritoProvider).value!.totalItems, 2);

      await expectLater(
        n.cambiarCantidad('l1', 3),
        throwsA(isA<ApiException>()),
      );
      expect(c.read(carritoProvider).value!.totalItems, 2);
    });

    test('cambiar cantidad, quitar con 0 y vaciar', () async {
      final c = _contenedor(CarritoApiFalso());
      await c.read(carritoProvider.future);
      final n = c.read(carritoProvider.notifier);
      await n.agregar(libroDePrueba(1));
      await n.agregar(libroDePrueba(2));

      await n.cambiarCantidad('l1', 4);
      expect(c.read(carritoProvider).value!.totalItems, 5);

      await n.cambiarCantidad('l2', 0);
      expect(c.read(carritoProvider).value!.items.single.libroId, 'l1');

      await n.vaciar();
      expect(c.read(carritoProvider).value!.estaVacio, isTrue);
      expect(await CarritoLocal().leer(), isEmpty);
    });

    test('un carrito guardado dañado se ignora', () async {
      SharedPreferences.setMockInitialValues({
        'carrito-invitado': '{no es json',
      });
      final c = _contenedor(CarritoApiFalso());
      expect((await c.read(carritoProvider.future)).estaVacio, isTrue);
    });
  });

  group('cliente (carrito en el servidor)', () {
    test('opera contra la API y no toca el teléfono', () async {
      final api = CarritoApiFalso();
      final c = _contenedor(api);
      await c.read(sesionProvider.notifier).iniciar('token');
      await c.read(carritoProvider.future);
      final n = c.read(carritoProvider.notifier);

      await n.agregar(libroDePrueba(1), cantidad: 2);
      await n.cambiarCantidad('l1', 5);
      await n.quitar('l1');

      expect(api.llamadas, [
        'obtener',
        'agregar l1 2',
        'actualizar l1 5',
        'quitar l1',
      ]);
      expect(await CarritoLocal().leer(), isEmpty);
    });

    test('el error del servidor (sin stock) se propaga', () async {
      final api = CarritoApiFalso(stock: {'l1': 1});
      final c = _contenedor(api);
      await c.read(sesionProvider.notifier).iniciar('token');
      await c.read(carritoProvider.future);
      await expectLater(
        c.read(carritoProvider.notifier).agregar(libroDePrueba(1), cantidad: 2),
        throwsA(isA<ApiException>()),
      );
    });
  });

  group('fusión al iniciar sesión', () {
    test(
      'lo del visitante se suma al servidor y se limpia el teléfono',
      () async {
        final api = CarritoApiFalso(
          inicial: const [
            ItemCarrito(
              libroId: 'l1',
              cantidad: 1,
              titulo: 'Libro 1',
              precioVenta: 101,
              stockActual: 5,
            ),
          ],
        );
        final c = _contenedor(api);
        await c.read(carritoProvider.future);
        final n = c.read(carritoProvider.notifier);
        await n.agregar(libroDePrueba(1), cantidad: 2);
        await n.agregar(libroDePrueba(2));

        await c.read(sesionProvider.notifier).iniciar('token');
        final carrito = await c.read(carritoProvider.future);

        expect(carrito.items.map((i) => '${i.libroId}x${i.cantidad}'), [
          'l1x3',
          'l2x1',
        ]);
        expect(await CarritoLocal().leer(), isEmpty);
      },
    );

    test(
      'lo que el servidor rechaza por stock se descarta sin fallar',
      () async {
        final api = CarritoApiFalso(stock: {'l2': 0});
        final c = _contenedor(api);
        await c.read(carritoProvider.future);
        final n = c.read(carritoProvider.notifier);
        await n.agregar(libroDePrueba(1));
        await n.agregar(libroDePrueba(2));

        await c.read(sesionProvider.notifier).iniciar('token');
        final carrito = await c.read(carritoProvider.future);

        expect(carrito.items.map((i) => i.libroId), ['l1']);
        expect(await CarritoLocal().leer(), isEmpty);
      },
    );

    test('al cerrar sesión se vuelve al carrito local (vacío)', () async {
      final api = CarritoApiFalso();
      final c = _contenedor(api);
      await c.read(sesionProvider.notifier).iniciar('token');
      await c.read(carritoProvider.future);
      await c.read(carritoProvider.notifier).agregar(libroDePrueba(1));

      await c.read(sesionProvider.notifier).cerrar();
      expect((await c.read(carritoProvider.future)).estaVacio, isTrue);
    });
  });
}
