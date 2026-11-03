import 'package:bibliohub/core/auth/sesion_provider.dart';
import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/carrito/carrito_provider.dart';
import 'package:bibliohub/domain/carrito/carrito_service.dart';
import 'package:bibliohub/domain/deseos/deseos_service.dart';
import 'package:bibliohub/features/deseos/lista_deseos_page.dart';
import 'package:bibliohub/widgets/libro_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import '../support/carrito_falso.dart';
import '../support/catalogo_falso.dart';
import '../support/deseos_falsos.dart';

class _Tokens implements TokenStorage {
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

Future<ProviderContainer> _montar(
  WidgetTester tester,
  Widget pagina, {
  required DeseosApiFalsa api,
  bool conSesion = true,
}) async {
  tester.view.physicalSize = const Size(1080, 3000);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: sinReintentos,
      overrides: [
        tokenStorageProvider.overrideWithValue(_Tokens()),
        deseosApiProvider.overrideWithValue(api),
        carritoApiProvider.overrideWithValue(CarritoApiFalso()),
      ],
      child: MaterialApp(
        theme: AppTheme.claro,
        home: Scaffold(body: pagina),
      ),
    ),
  );
  final contenedor = ProviderScope.containerOf(
    tester.element(find.byType(MaterialApp)),
  );
  if (conSesion) await contenedor.read(sesionProvider.notifier).iniciar('t');
  await tester.pumpAndSettle();
  return contenedor;
}

Widget _tarjeta({int n = 1, int stock = 5, VoidCallback? alPulsar}) => SizedBox(
  width: 160,
  height: 330,
  child: LibroCard(
    libro: libroDePrueba(n, stock: stock),
    alPulsar: alPulsar ?? () {},
  ),
);

Finder _corazon(String titulo) =>
    find.byTooltip(RegExp('(Guardar|Quitar) $titulo (en|de) favoritos'));

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('corazón', () {
    testWidgets('un visitante es invitado a iniciar sesión, no se le obliga', (
      tester,
    ) async {
      final api = DeseosApiFalsa();
      await _montar(tester, _tarjeta(), api: api, conSesion: false);
      await tester.tap(_corazon('Libro 1'));
      await tester.pumpAndSettle();
      expect(
        find.text('Inicia sesión para guardar tus favoritos'),
        findsOneWidget,
      );
      expect(find.text('Iniciar sesión'), findsOneWidget);
      expect(api.llamadas, isEmpty);
    });

    testWidgets('el cliente guarda y quita un libro', (tester) async {
      final api = DeseosApiFalsa();
      await _montar(tester, _tarjeta(), api: api);
      expect(find.byIcon(Icons.favorite), findsNothing);

      await tester.tap(_corazon('Libro 1'));
      await tester.pumpAndSettle();
      expect(api.llamadas, ['agregar l1']);
      expect(find.byIcon(Icons.favorite), findsOneWidget);
      expect(find.text('Agregado a tu lista de deseos'), findsOneWidget);

      await tester.tap(_corazon('Libro 1'));
      await tester.pumpAndSettle();
      expect(api.llamadas, ['agregar l1', 'quitar l1']);
      expect(find.byIcon(Icons.favorite), findsNothing);
      expect(find.text('Quitado de tu lista de deseos'), findsOneWidget);
    });

    testWidgets('un libro ya guardado aparece con el corazón lleno', (
      tester,
    ) async {
      await _montar(tester, _tarjeta(), api: DeseosApiFalsa(ids: {'l1'}));
      expect(find.byIcon(Icons.favorite), findsOneWidget);
      expect(find.byTooltip('Quitar Libro 1 de favoritos'), findsOneWidget);
    });

    testWidgets(
      'si el servidor falla el corazón vuelve a como estaba y avisa',
      (tester) async {
        final api = DeseosApiFalsa()..falla = true;
        await _montar(tester, _tarjeta(), api: api);
        await tester.tap(_corazon('Libro 1'));
        await tester.pumpAndSettle();
        expect(find.byIcon(Icons.favorite), findsNothing);
        expect(find.text('sin conexión'), findsOneWidget);
      },
    );

    testWidgets('tocar el corazón no abre la ficha del libro', (tester) async {
      var abierto = false;
      await _montar(
        tester,
        _tarjeta(alPulsar: () => abierto = true),
        api: DeseosApiFalsa(),
      );
      await tester.tap(_corazon('Libro 1'));
      await tester.pumpAndSettle();
      expect(abierto, isFalse);
      await tester.tap(find.text('Libro 1').first);
      expect(abierto, isTrue);
    });
  });

  group('lista de deseos', () {
    testWidgets('lista los libros guardados', (tester) async {
      await _montar(
        tester,
        const ListaDeseosPage(),
        api: DeseosApiFalsa(
          ids: {'l1', 'l2'},
          libros: [libroDePrueba(1), libroDePrueba(2)],
        ),
      );
      expect(find.text('Libro 1'), findsWidgets);
      expect(find.text('Libro 2'), findsWidgets);
      expect(find.text('Mover al carrito'), findsNWidgets(2));
    });

    testWidgets('sin libros invita a explorar', (tester) async {
      await _montar(tester, const ListaDeseosPage(), api: DeseosApiFalsa());
      expect(find.text('Tu lista está vacía'), findsOneWidget);
      expect(find.text('Explorar el catálogo'), findsOneWidget);
    });

    testWidgets('mover al carrito lo agrega y lo quita de la lista', (
      tester,
    ) async {
      final api = DeseosApiFalsa(ids: {'l1'}, libros: [libroDePrueba(1)]);
      final c = await _montar(tester, const ListaDeseosPage(), api: api);
      await tester.tap(find.text('Mover al carrito'));
      await tester.pumpAndSettle();
      expect(c.read(carritoProvider).value!.totalItems, 1);
      expect(api.llamadas, ['quitar l1']);
      expect(find.text('Movido al carrito'), findsOneWidget);
      expect(find.text('Tu lista está vacía'), findsOneWidget);
    });

    testWidgets('un libro agotado no se puede mover', (tester) async {
      await _montar(
        tester,
        const ListaDeseosPage(),
        api: DeseosApiFalsa(ids: {'l1'}, libros: [libroDePrueba(1, stock: 0)]),
      );
      final boton = tester.widget<FilledButton>(find.bySubtype<FilledButton>());
      expect(boton.onPressed, isNull);
      expect(find.text('Agotado'), findsOneWidget);
    });

    testWidgets('quitar un libro de la lista', (tester) async {
      final api = DeseosApiFalsa(
        ids: {'l1', 'l2'},
        libros: [libroDePrueba(1), libroDePrueba(2)],
      );
      await _montar(tester, const ListaDeseosPage(), api: api);
      await tester.tap(find.byTooltip('Quitar Libro 1 de la lista'));
      await tester.pumpAndSettle();
      expect(api.llamadas, ['quitar l1']);
      expect(find.text('Mover al carrito'), findsOneWidget);
    });

    testWidgets(
      'si el libro no cabe en el carrito se queda en la lista y avisa',
      (tester) async {
        final api = DeseosApiFalsa(ids: {'l1'}, libros: [libroDePrueba(1)]);
        final c = await _montar(tester, const ListaDeseosPage(), api: api);
        // El carrito del servidor ya tiene todas las unidades disponibles de ese libro.
        await c
            .read(carritoProvider.notifier)
            .agregar(libroDePrueba(1), cantidad: 99);
        await tester.pumpAndSettle();
        await tester.tap(find.text('Mover al carrito'));
        await tester.pumpAndSettle();
        expect(api.llamadas, isEmpty);
        expect(find.text('Libro 1'), findsWidgets);
      },
    );
  });
}
