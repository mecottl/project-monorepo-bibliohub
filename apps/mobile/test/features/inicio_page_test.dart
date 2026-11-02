import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/domain/catalogo/categoria.dart';
import 'package:bibliohub/features/inicio/inicio_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

Widget _app(Future<List<Categoria>> Function() cargar) => ProviderScope(
  retry: sinReintentos,
  overrides: [categoriasProvider.overrideWith((ref) => cargar())],
  child: MaterialApp(
    theme: AppTheme.claro,
    darkTheme: AppTheme.oscuro,
    home: const InicioPage(),
  ),
);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('muestra las categorías', (tester) async {
    await tester.pumpWidget(
      _app(
        () async => const [
          Categoria(id: '1', nombre: 'Misterio'),
          Categoria(id: '2', nombre: 'Fantasía'),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Misterio'), findsOneWidget);
    expect(find.text('Fantasía'), findsOneWidget);
  });

  testWidgets('sin categorías lo dice', (tester) async {
    await tester.pumpWidget(_app(() async => const []));
    await tester.pumpAndSettle();
    expect(find.text('Aún no hay categorías.'), findsOneWidget);
  });

  testWidgets('si la API falla muestra el error y permite reintentar', (
    tester,
  ) async {
    var intentos = 0;
    await tester.pumpWidget(
      _app(() async {
        intentos++;
        if (intentos == 1) {
          throw const ApiException('No se pudo conectar con el servidor.');
        }
        return const [Categoria(id: '1', nombre: 'Misterio')];
      }),
    );
    await tester.pumpAndSettle();
    expect(find.text('No se pudo conectar con el servidor.'), findsOneWidget);

    await tester.tap(find.text('Reintentar'));
    await tester.pumpAndSettle();
    expect(find.text('Misterio'), findsOneWidget);
  });
}
