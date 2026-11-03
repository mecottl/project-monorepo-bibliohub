import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/domain/catalogo/filtros_catalogo.dart';
import 'package:bibliohub/features/catalogo/catalogo_page.dart';
import 'package:bibliohub/features/catalogo/libro_detalle_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../support/catalogo_falso.dart';

Widget _app(Widget pantalla, CatalogoFalso catalogo) => ProviderScope(
  retry: sinReintentos,
  overrides: [catalogoServiceProvider.overrideWithValue(catalogo)],
  child: MaterialApp(theme: AppTheme.claro, home: pantalla),
);

/// El indicador del pie gira mientras hay más páginas: pumpAndSettle no terminaría.
Future<void> _asentar(WidgetTester tester) async {
  for (var i = 0; i < 5; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('lista los libros con total y categorías', (tester) async {
    final catalogo = CatalogoFalso(
      datos: [for (var i = 1; i <= 3; i++) libroDePrueba(i)],
    );
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();
    expect(find.text('3 libros'), findsOneWidget);
    expect(find.text('Libro 1'), findsWidgets);
    expect(find.text('Todas'), findsOneWidget);
    expect(find.text('Misterio'), findsOneWidget);
  });

  testWidgets('marca los libros agotados', (tester) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1, stock: 0)]);
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();
    expect(find.text('Agotado'), findsOneWidget);
  });

  testWidgets('el scroll infinito pide la siguiente página una sola vez', (
    tester,
  ) async {
    final catalogo = CatalogoFalso(
      datos: [for (var i = 1; i <= 30; i++) libroDePrueba(i)],
    );
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await _asentar(tester);
    expect(catalogo.paginasPedidas, [1]);

    await tester.drag(find.byType(CustomScrollView), const Offset(0, -3000));
    await _asentar(tester);
    expect(catalogo.paginasPedidas, [1, 2]);

    await tester.drag(find.byType(CustomScrollView), const Offset(0, -6000));
    await _asentar(tester);
    expect(catalogo.paginasPedidas, [1, 2, 3]);

    // Última página: no se pide más.
    await tester.drag(find.byType(CustomScrollView), const Offset(0, -6000));
    await _asentar(tester);
    expect(catalogo.paginasPedidas, [1, 2, 3]);
  });

  testWidgets('sin resultados ofrece limpiar la búsqueda', (tester) async {
    final catalogo = CatalogoFalso();
    await tester.pumpWidget(
      _app(const CatalogoPage(busqueda: 'zzz'), catalogo),
    );
    await tester.pumpAndSettle();
    expect(
      find.text('No encontramos libros con esos filtros.'),
      findsOneWidget,
    );
    expect(catalogo.filtrosPedidos.last.busqueda, 'zzz');

    await tester.tap(find.text('Limpiar búsqueda y filtros'));
    await tester.pumpAndSettle();
    expect(catalogo.filtrosPedidos.last, const FiltrosCatalogo());
  });

  testWidgets('elegir una categoría vuelve a consultar con ese filtro', (
    tester,
  ) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1)]);
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ChoiceChip, 'Misterio'));
    await tester.pumpAndSettle();
    expect(catalogo.filtrosPedidos.last.categoriaId, 'c1');
  });

  testWidgets('los filtros de la hoja se aplican', (tester) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1)]);
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Filtros'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Precio: menor a mayor'));
    await tester.enterText(find.widgetWithText(TextField, 'Máximo'), '200');
    await tester.tap(find.byType(Switch));
    await tester.pump();
    await tester.tap(find.text('Aplicar'));
    await tester.pumpAndSettle();

    final f = catalogo.filtrosPedidos.last;
    expect(f.orden, OrdenCatalogo.precioAsc);
    expect(f.precioMax, 200);
    expect(f.soloDisponibles, isTrue);
    expect(find.byTooltip('Filtros (3 activos)'), findsOneWidget);
  });

  testWidgets('un rango de precio inválido no se aplica', (tester) async {
    final catalogo = CatalogoFalso(datos: [libroDePrueba(1)]);
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Filtros'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, 'Mínimo'), '300');
    await tester.enterText(find.widgetWithText(TextField, 'Máximo'), '100');
    await tester.tap(find.text('Aplicar'));
    await tester.pumpAndSettle();
    expect(find.text('El mínimo no puede superar al máximo'), findsOneWidget);
    expect(find.text('Aplicar'), findsOneWidget);
  });

  testWidgets('si la API falla muestra el error y reintenta', (tester) async {
    final catalogo = CatalogoFalso(
      falla: const ApiException('No se pudo conectar con el servidor.'),
    );
    await tester.pumpWidget(_app(const CatalogoPage(), catalogo));
    await tester.pumpAndSettle();
    expect(find.text('No se pudo conectar con el servidor.'), findsOneWidget);
    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(catalogo.paginasPedidas.length, 2);
  });

  testWidgets('la ficha muestra los datos y sugeridos, y navega a otro libro', (
    tester,
  ) async {
    final catalogo = CatalogoFalso(
      datos: [
        libroDePrueba(1, sinopsis: 'Una historia de misterio.'),
        libroDePrueba(2),
        libroDePrueba(3),
      ],
    );
    final router = GoRouter(
      initialLocation: '/libro/l1',
      routes: [
        GoRoute(
          path: '/libro/:id',
          builder: (_, estado) =>
              LibroDetallePage(id: estado.pathParameters['id']!),
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        retry: sinReintentos,
        overrides: [catalogoServiceProvider.overrideWithValue(catalogo)],
        child: MaterialApp.router(theme: AppTheme.claro, routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Libro 1'), findsWidgets);
    expect(find.text('Autora Uno'), findsWidgets);
    expect(find.text('Disponible'), findsOneWidget);
    expect(find.text(r'$101.00'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Editorial X'),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Editorial X'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Una historia de misterio.'),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Una historia de misterio.'), findsOneWidget);
    expect(find.text('También te puede gustar'), findsOneWidget);
    // El libro actual no se sugiere a sí mismo.
    expect(find.text('Libro 2'), findsWidgets);
    expect(find.text('Libro 3'), findsWidgets);

    await tester.scrollUntilVisible(
      find.text('Libro 2').first,
      100,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Libro 2').first);
    await tester.pumpAndSettle();
    expect(find.text(r'$102.00'), findsOneWidget);
  });

  testWidgets('un libro inexistente lo avisa', (tester) async {
    final catalogo = CatalogoFalso(
      falla: const ApiException('Libro no encontrado', statusCode: 404),
    );
    await tester.pumpWidget(_app(const LibroDetallePage(id: 'nada'), catalogo));
    await tester.pumpAndSettle();
    expect(find.text('No encontramos este libro.'), findsOneWidget);
  });
}
