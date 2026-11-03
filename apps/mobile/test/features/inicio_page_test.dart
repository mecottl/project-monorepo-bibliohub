import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/domain/catalogo/categoria.dart';
import 'package:bibliohub/domain/catalogo/libro.dart';
import 'package:bibliohub/features/inicio/inicio_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import '../support/catalogo_falso.dart';

Widget _app({
  Future<List<Categoria>> Function()? categorias,
  Future<List<Libro>> Function()? destacados,
}) => ProviderScope(
  retry: sinReintentos,
  overrides: [
    categoriasProvider.overrideWith(
      (ref) => (categorias ?? () async => const <Categoria>[])(),
    ),
    destacadosProvider.overrideWith(
      (ref) => (destacados ?? () async => const <Libro>[])(),
    ),
  ],
  child: MaterialApp(
    theme: AppTheme.claro,
    darkTheme: AppTheme.oscuro,
    home: const InicioPage(),
  ),
);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('muestra buscador, categorías y destacados', (tester) async {
    await tester.pumpWidget(
      _app(
        categorias: () async => const [
          Categoria(id: '1', nombre: 'Misterio'),
          Categoria(id: '2', nombre: 'Fantasía'),
        ],
        destacados: () async => [libroDePrueba(1), libroDePrueba(2)],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Busca por título, autor o ISBN'), findsOneWidget);
    expect(find.text('Misterio'), findsOneWidget);
    expect(find.text('Fantasía'), findsOneWidget);
    expect(find.text('Libro 1'), findsWidgets);
    expect(find.text(r'$101.00'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Ver todo el catálogo'),
      100,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Ver todo el catálogo'), findsOneWidget);
  });

  testWidgets('sin categorías ni libros lo dice', (tester) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    expect(find.text('Aún no hay categorías.'), findsOneWidget);
    expect(find.text('Aún no hay libros en el catálogo.'), findsOneWidget);
  });

  testWidgets('si la API falla muestra el error y permite reintentar', (
    tester,
  ) async {
    var intentos = 0;
    await tester.pumpWidget(
      _app(
        categorias: () async {
          intentos++;
          if (intentos == 1) {
            throw const ApiException('No se pudo conectar con el servidor.');
          }
          return const [Categoria(id: '1', nombre: 'Misterio')];
        },
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('No se pudo conectar con el servidor.'), findsOneWidget);

    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(find.text('Misterio'), findsOneWidget);
    expect(find.text('No se pudo conectar con el servidor.'), findsNothing);
  });
}
