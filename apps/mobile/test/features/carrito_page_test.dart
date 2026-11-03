import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/carrito/carrito_provider.dart';
import 'package:bibliohub/domain/carrito/carrito_service.dart';
import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/features/carrito/carrito_page.dart';
import 'package:bibliohub/features/catalogo/libro_detalle_page.dart';
import 'package:bibliohub/features/shell/shell_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/carrito_falso.dart';
import '../support/catalogo_falso.dart';

Widget _app(Widget home, {CatalogoFalso? catalogo}) => ProviderScope(
  retry: sinReintentos,
  overrides: [
    carritoApiProvider.overrideWithValue(CarritoApiFalso()),
    if (catalogo != null) catalogoServiceProvider.overrideWithValue(catalogo),
  ],
  child: MaterialApp(theme: AppTheme.claro, home: home),
);

ProviderContainer _contenedor(WidgetTester tester) =>
    ProviderScope.containerOf(tester.element(find.byType(Scaffold).first));

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('un carrito vacío invita a explorar el catálogo', (tester) async {
    await tester.pumpWidget(_app(const CarritoPage()));
    await tester.pumpAndSettle();
    expect(find.text('Tu carrito está vacío'), findsOneWidget);
    expect(find.text('Explorar el catálogo'), findsOneWidget);
    expect(find.text('Vaciar'), findsNothing);
  });

  testWidgets('muestra líneas, subtotal y cambia cantidades', (tester) async {
    await tester.pumpWidget(_app(const CarritoPage()));
    await tester.pumpAndSettle();
    final n = _contenedor(tester).read(carritoProvider.notifier);
    await n.agregar(libroDePrueba(1), cantidad: 2);
    await n.agregar(libroDePrueba(2));
    await tester.pumpAndSettle();

    expect(find.text('Subtotal (3 libros)'), findsOneWidget);
    expect(find.text(r'$304.00'), findsOneWidget);

    await tester.tap(find.byTooltip('Agregar una unidad de Libro 1'));
    await tester.pumpAndSettle();
    expect(find.text('Subtotal (4 libros)'), findsOneWidget);

    await tester.tap(find.byTooltip('Quitar una unidad de Libro 1'));
    await tester.tap(find.byTooltip('Quitar Libro 2'));
    await tester.pumpAndSettle();
    expect(find.text('Subtotal (2 libros)'), findsOneWidget);
    expect(find.text('Libro 2'), findsNothing);
  });

  testWidgets('en el tope de stock avisa y no deja sumar', (tester) async {
    await tester.pumpWidget(_app(const CarritoPage()));
    await tester.pumpAndSettle();
    await _contenedor(tester)
        .read(carritoProvider.notifier)
        .agregar(libroDePrueba(1, stock: 2), cantidad: 2);
    await tester.pumpAndSettle();

    expect(find.text('Solo quedan 2 unidades'), findsOneWidget);
    final mas = tester.widget<IconButton>(
      find.widgetWithIcon(IconButton, Icons.add),
    );
    expect(mas.onPressed, isNull);
  });

  testWidgets('vaciar pide confirmación', (tester) async {
    await tester.pumpWidget(_app(const CarritoPage()));
    await tester.pumpAndSettle();
    await _contenedor(
      tester,
    ).read(carritoProvider.notifier).agregar(libroDePrueba(1));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Vaciar'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancelar'));
    await tester.pumpAndSettle();
    expect(find.text('Libro 1'), findsWidgets);

    await tester.tap(find.text('Vaciar'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.text('Vaciar'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Tu carrito está vacío'), findsOneWidget);
  });

  testWidgets('la ficha agrega al carrito sin pedir sesión', (tester) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1)]);
    await tester.pumpWidget(
      _app(const LibroDetallePage(id: 'l1'), catalogo: catalogo),
    );
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(
      find.text('Agregar al carrito'),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Agregar al carrito'));
    await tester.pumpAndSettle();
    expect(find.text('Agregado al carrito'), findsOneWidget);
    expect(find.text('Ver carrito'), findsOneWidget);
    expect(_contenedor(tester).read(cantidadEnCarritoProvider), 1);
  });

  testWidgets('un libro agotado no se puede agregar', (tester) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1, stock: 0)]);
    await tester.pumpWidget(
      _app(const LibroDetallePage(id: 'l1'), catalogo: catalogo),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.byIcon(Icons.add_shopping_cart),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    final boton = tester.widget<FilledButton>(find.bySubtype<FilledButton>());
    expect(boton.onPressed, isNull);
    expect(find.text('Agotado'), findsWidgets);
  });

  testWidgets('la barra inferior muestra la cantidad en el carrito', (
    tester,
  ) async {
    final router = GoRouter(
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (_, _, nav) => ShellPage(navegacion: nav),
          branches: [
            for (final ruta in ['/', '/catalogo', '/carrito'])
              StatefulShellBranch(
                routes: [
                  GoRoute(
                    path: ruta,
                    builder: (_, _) => Center(child: Text('pantalla $ruta')),
                  ),
                ],
              ),
          ],
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: sinReintentos,
        overrides: [carritoApiProvider.overrideWithValue(CarritoApiFalso())],
        child: MaterialApp.router(theme: AppTheme.claro, routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(Badge), findsOneWidget);
    expect(tester.widget<Badge>(find.byType(Badge)).isLabelVisible, isFalse);

    final c = ProviderScope.containerOf(tester.element(find.byType(Scaffold)));
    await c
        .read(carritoProvider.notifier)
        .agregar(libroDePrueba(1), cantidad: 3);
    await tester.pumpAndSettle();
    expect(find.text('3'), findsOneWidget);

    await tester.tap(find.text('Catálogo'));
    await tester.pumpAndSettle();
    expect(find.text('pantalla /catalogo'), findsOneWidget);
  });
}
