import 'dart:async';

import 'package:bibliohub/core/auth/sesion_provider.dart';
import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/catalogo/catalogo_service.dart';
import 'package:bibliohub/domain/catalogo/categoria.dart';
import 'package:bibliohub/domain/catalogo/libro.dart';
import 'package:bibliohub/features/splash/splash_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

class _Tokens implements TokenStorage {
  _Tokens([this.token]);
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

Future<ProviderContainer> _montar(
  WidgetTester tester, {
  String? token,
  Future<List<Categoria>> Function()? categorias,
  Future<List<Libro>> Function()? destacados,
  bool sinAnimaciones = false,
}) async {
  final router = GoRouter(
    initialLocation: '/splash',
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const SplashPage()),
      GoRoute(path: '/', builder: (_, _) => const Text('pantalla de inicio')),
    ],
  );
  await tester.pumpWidget(
    ProviderScope(
      retry: sinReintentos,
      overrides: [
        tokenStorageProvider.overrideWithValue(_Tokens(token)),
        categoriasProvider.overrideWith(
          (ref) => (categorias ?? () async => const <Categoria>[])(),
        ),
        destacadosProvider.overrideWith(
          (ref) => (destacados ?? () async => const <Libro>[])(),
        ),
      ],
      child: MaterialApp.router(
        theme: AppTheme.claro,
        routerConfig: router,
        builder: (context, hijo) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(disableAnimations: sinAnimaciones),
          child: hijo!,
        ),
      ),
    ),
  );
  return ProviderScope.containerOf(tester.element(find.byType(SplashPage)));
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('muestra la marca y ningún botón', (tester) async {
    await _montar(tester);
    await tester.pump();
    expect(find.text('BiblioHub'), findsOneWidget);
    expect(find.text('Tu próxima historia empieza aquí'), findsOneWidget);
    expect(find.byType(ButtonStyleButton), findsNothing);
    expect(find.bySemanticsLabel('Cargando BiblioHub'), findsOneWidget);
    // Deja pasar el tiempo para cerrar la pantalla antes de terminar la prueba.
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
  });

  testWidgets('dura al menos la mínima aunque todo cargue al instante', (
    tester,
  ) async {
    await _montar(tester);
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(SplashPage), findsOneWidget);
    expect(find.text('pantalla de inicio'), findsNothing);

    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('pantalla de inicio'), findsOneWidget);
  });

  testWidgets('restaura la sesión guardada antes de pasar al inicio', (
    tester,
  ) async {
    final c = await _montar(tester, token: 'guardado');
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(c.read(sesionProvider), isTrue);
    expect(find.text('pantalla de inicio'), findsOneWidget);
  });

  testWidgets('sin sesión guardada entra como visitante', (tester) async {
    final c = await _montar(tester);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(c.read(sesionProvider), isFalse);
    expect(find.text('pantalla de inicio'), findsOneWidget);
  });

  testWidgets(
    'si la API no responde no se queda atascada: pasa al llegar a la máxima',
    (tester) async {
      final nunca = Completer<List<Categoria>>();
      await _montar(tester, categorias: () => nunca.future);
      await tester.pump(const Duration(seconds: 4));
      expect(find.byType(SplashPage), findsOneWidget);

      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(find.text('pantalla de inicio'), findsOneWidget);
    },
  );

  testWidgets('si la API falla igual pasa al inicio', (tester) async {
    await _montar(
      tester,
      categorias: () async => throw const ApiException('sin conexión'),
      destacados: () async => throw const ApiException('sin conexión'),
    );
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('pantalla de inicio'), findsOneWidget);
  });

  testWidgets('con "reducir movimiento" no hay animación de entrada', (
    tester,
  ) async {
    await _montar(tester, sinAnimaciones: true);
    await tester.pump();
    expect(find.byType(TweenAnimationBuilder<double>), findsNothing);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
  });

  testWidgets('con animaciones el texto aparece con un fundido', (
    tester,
  ) async {
    await _montar(tester);
    await tester.pump();
    expect(find.byType(TweenAnimationBuilder<double>), findsOneWidget);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
  });
}
