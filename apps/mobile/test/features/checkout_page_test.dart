import 'package:bibliohub/core/auth/sesion_provider.dart';
import 'package:bibliohub/core/auth/token_storage.dart';
import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/carrito/carrito.dart';
import 'package:bibliohub/domain/carrito/carrito_provider.dart';
import 'package:bibliohub/domain/carrito/carrito_service.dart';
import 'package:bibliohub/domain/pedidos/checkout_service.dart';
import 'package:bibliohub/domain/pedidos/pasarela_pago.dart';
import 'package:bibliohub/features/checkout/checkout_page.dart';
import 'package:bibliohub/features/checkout/pedido_confirmado_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/carrito_falso.dart';
import '../support/catalogo_falso.dart';
import '../support/checkout_falso.dart';

class _Tokens implements TokenStorage {
  String? token;
  @override
  Future<String?> leer() async => token;
  @override
  Future<void> guardar(String t) async => token = t;
  @override
  Future<void> borrar() async => token = null;
}

late GoRouter _router;

Future<ProviderContainer> _montar(
  WidgetTester tester, {
  required CheckoutApiFalsa api,
  required PasarelaFalsa pasarela,
  bool conSesion = false,
}) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  _router = GoRouter(
    initialLocation: '/checkout',
    routes: [
      GoRoute(path: '/checkout', builder: (_, _) => const CheckoutPage()),
      GoRoute(
        path: '/pedido-confirmado',
        builder: (_, estado) => Text(
          'confirmado ${estado.uri.queryParameters['id']}',
          textDirection: TextDirection.ltr,
        ),
      ),
      GoRoute(
        path: '/carrito',
        builder: (_, _) => const Text('pantalla carrito'),
      ),
      GoRoute(path: '/login', builder: (_, _) => const Text('pantalla login')),
      GoRoute(
        path: '/registro',
        builder: (_, _) => const Text('pantalla registro'),
      ),
    ],
  );
  final item = ItemCarrito.deLibro(libroDePrueba(1), 1);
  await tester.pumpWidget(
    ProviderScope(
      retry: sinReintentos,
      overrides: [
        tokenStorageProvider.overrideWithValue(_Tokens()),
        checkoutApiProvider.overrideWithValue(api),
        pasarelaPagoProvider.overrideWithValue(pasarela),
        carritoApiProvider.overrideWithValue(CarritoApiFalso(inicial: [item])),
      ],
      child: MaterialApp.router(theme: AppTheme.claro, routerConfig: _router),
    ),
  );
  final contenedor = ProviderScope.containerOf(
    tester.element(find.byType(MaterialApp)),
  );
  if (conSesion) {
    await contenedor.read(sesionProvider.notifier).iniciar('token');
  } else {
    // El carrito del visitante vive en el teléfono.
    await contenedor.read(carritoProvider.notifier).agregar(libroDePrueba(1));
  }
  await tester.pumpAndSettle();
  return contenedor;
}

Finder _boton(String texto) => find.widgetWithText(FilledButton, texto);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('invitado', () {
    testWidgets('el visitante elige cómo comprar y no se exige cuenta', (
      tester,
    ) async {
      await _montar(tester, api: CheckoutApiFalsa(), pasarela: PasarelaFalsa());
      expect(find.text('¿Cómo quieres comprar?'), findsOneWidget);
      expect(find.text('Continuar como invitado'), findsOneWidget);

      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();
      expect(find.text('Datos y entrega'), findsWidgets);
    });

    testWidgets('teléfono y correo opcionales se validan si se escriben', (
      tester,
    ) async {
      final api = CheckoutApiFalsa();
      await _montar(tester, api: api, pasarela: PasarelaFalsa());
      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Teléfono (opcional)'),
        '123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Correo (opcional)'),
        'no-es-correo',
      );
      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();
      expect(
        find.text('El teléfono debe contener solo dígitos (10)'),
        findsOneWidget,
      );
      expect(find.text('Escribe un correo válido'), findsOneWidget);
      expect(api.llamadas, isEmpty);
    });

    testWidgets('recoger en tienda: totales, pago y confirmación', (
      tester,
    ) async {
      final api = CheckoutApiFalsa();
      final pasarela = PasarelaFalsa();
      final c = await _montar(tester, api: api, pasarela: pasarela);
      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();

      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();
      expect(api.llamadas, ['iniciarInvitado']);
      expect(api.ultimoInvitado!['items'], 1);
      expect(api.ultimoInvitado!['direccion'], isNull);
      expect(find.text(r'$330.94'), findsWidgets);
      expect(find.text('Pagar \$330.94'), findsOneWidget);

      await tester.tap(_boton(r'Pagar $330.94'));
      await tester.pumpAndSettle();
      expect(pasarela.llamadas, [r'nueva pi_999_secret_xyz Pagar $330.94']);
      expect(api.llamadas.last, 'confirmarPago pi_999 invitado');
      expect(find.textContaining('confirmado abcdef12'), findsOneWidget);
      // La compra vació el carrito del teléfono.
      expect(c.read(carritoProvider).value!.estaVacio, isTrue);
    });

    testWidgets('envío a domicilio pide la dirección completa', (tester) async {
      final api = CheckoutApiFalsa();
      await _montar(tester, api: api, pasarela: PasarelaFalsa());
      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Envío a domicilio'));
      await tester.pumpAndSettle();
      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();
      expect(find.text('Escribe la calle y el número'), findsOneWidget);
      expect(find.text('Escribe la ciudad'), findsOneWidget);
      expect(api.llamadas, isEmpty);

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Calle y número'),
        'Calle 1',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Ciudad'),
        'Mérida',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Estado'),
        'Yucatán',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'C. P.'),
        '97000',
      );
      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();
      expect(api.ultimoInvitado!['direccion'], 'Calle 1');
      expect(find.text(r'$80.00'), findsWidgets);
    });

    testWidgets('el paso de atrás vuelve a los datos', (tester) async {
      final api = CheckoutApiFalsa();
      await _montar(tester, api: api, pasarela: PasarelaFalsa());
      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();
      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Atrás'));
      await tester.pumpAndSettle();
      expect(find.text('Teléfono (opcional)'), findsOneWidget);
    });
  });

  group('cliente', () {
    testWidgets('con sesión va directo a Entrega con tres pasos', (
      tester,
    ) async {
      await _montar(
        tester,
        api: CheckoutApiFalsa(),
        pasarela: PasarelaFalsa(),
        conSesion: true,
      );
      expect(find.text('Entrega'), findsWidgets);
      expect(find.text('¿Cómo quieres comprar?'), findsNothing);
      expect(find.text('3'), findsOneWidget);
    });

    testWidgets('el envío exige una dirección y preselecciona la principal', (
      tester,
    ) async {
      await _montar(
        tester,
        api: CheckoutApiFalsa(direccionesLista: [direccionPrueba]),
        pasarela: PasarelaFalsa(),
        conSesion: true,
      );
      await tester.tap(find.text('Envío a domicilio'));
      await tester.pumpAndSettle();
      expect(
        find.text('Calle 5 de Mayo 10, Centro, Mérida, Yucatán, CP 97000'),
        findsOneWidget,
      );
      expect(find.text('Principal'), findsOneWidget);
      expect(
        tester.widget<FilledButton>(_boton('Continuar')).onPressed,
        isNotNull,
      );
    });

    testWidgets('sin direcciones no se puede continuar con envío', (
      tester,
    ) async {
      await _montar(
        tester,
        api: CheckoutApiFalsa(),
        pasarela: PasarelaFalsa(),
        conSesion: true,
      );
      await tester.tap(find.text('Envío a domicilio'));
      await tester.pumpAndSettle();
      expect(find.text('Agregar una dirección'), findsOneWidget);
      expect(
        tester.widget<FilledButton>(_boton('Continuar')).onPressed,
        isNull,
      );
    });

    testWidgets(
      'puntos: aplica el descuento del servidor y paga con la tarjeta predeterminada',
      (tester) async {
        final api = CheckoutApiFalsa(
          direccionesLista: [direccionPrueba],
          tarjetasLista: [tarjetaPrueba],
          saldo: 33,
        );
        final pasarela = PasarelaFalsa();
        await _montar(tester, api: api, pasarela: pasarela, conSesion: true);

        await tester.tap(_boton('Continuar')); // Entrega → Puntos
        await tester.pumpAndSettle();
        expect(
          find.text(
            'Tienes 33 puntos disponibles. Cada punto descuenta de tu compra.',
          ),
          findsOneWidget,
        );

        await tester.enterText(
          find.widgetWithText(TextField, 'Puntos a usar'),
          '20',
        );
        await tester.tap(find.text('Aplicar'));
        await tester.pumpAndSettle();
        expect(find.text('− \$20.00'), findsOneWidget);
        expect(find.text(r'$310.94'), findsOneWidget);

        await tester.tap(_boton('Continuar')); // Puntos → Pago
        await tester.pumpAndSettle();
        expect(find.text('Visa •••• 4242'), findsOneWidget);
        expect(find.text('Predeterminada'), findsOneWidget);

        await tester.tap(_boton(r'Pagar $310.94'));
        await tester.pumpAndSettle();
        expect(api.ultimoIniciar!['puntos'], 20);
        expect(api.ultimoIniciar!['metodoPagoId'], 'pm_1');
        expect(pasarela.llamadas, ['guardada pi_123_secret_abc pm_1']);
        expect(api.llamadas.last, 'confirmarPago pi_123 cliente');
        expect(find.textContaining('confirmado abcdef12'), findsOneWidget);
      },
    );

    testWidgets(
      'si el servidor rechaza los puntos muestra el error y conserva lo aplicado',
      (tester) async {
        final api = CheckoutApiFalsa(
          saldo: 33,
          errorTotales:
              'Estás usando más puntos de los necesarios para este pedido',
        );
        await _montar(
          tester,
          api: api,
          pasarela: PasarelaFalsa(),
          conSesion: true,
        );
        await tester.tap(_boton('Continuar'));
        await tester.pumpAndSettle();

        await tester.enterText(
          find.widgetWithText(TextField, 'Puntos a usar'),
          '30',
        );
        await tester.tap(find.text('Aplicar'));
        await tester.pumpAndSettle();
        expect(
          find.text(
            'Estás usando más puntos de los necesarios para este pedido',
          ),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'sin tarjetas guardadas paga con tarjeta nueva y puede guardarla',
      (tester) async {
        final api = CheckoutApiFalsa(saldo: 0);
        final pasarela = PasarelaFalsa();
        await _montar(tester, api: api, pasarela: pasarela, conSesion: true);
        await tester.tap(_boton('Continuar'));
        await tester.pumpAndSettle();
        expect(
          find.text('Aún no tienes puntos. Los ganas con tus compras.'),
          findsOneWidget,
        );
        await tester.tap(_boton('Continuar'));
        await tester.pumpAndSettle();

        await tester.tap(find.byType(Checkbox));
        await tester.pump();
        await tester.tap(_boton(r'Pagar $330.94'));
        await tester.pumpAndSettle();
        expect(api.ultimoIniciar!['guardarTarjeta'], isTrue);
        expect(api.ultimoIniciar!['metodoPagoId'], isNull);
        expect(pasarela.llamadas.single, startsWith('nueva '));
      },
    );

    testWidgets(
      'usar otra tarjeta con tarjeta guardada abre la hoja de tarjeta nueva',
      (tester) async {
        final api = CheckoutApiFalsa(tarjetasLista: [tarjetaPrueba]);
        final pasarela = PasarelaFalsa();
        await _montar(tester, api: api, pasarela: pasarela, conSesion: true);
        await tester.tap(_boton('Continuar'));
        await tester.pumpAndSettle();
        await tester.tap(_boton('Continuar'));
        await tester.pumpAndSettle();

        await tester.tap(find.text('Usar otra tarjeta'));
        await tester.pumpAndSettle();
        await tester.tap(_boton(r'Pagar $330.94'));
        await tester.pumpAndSettle();
        expect(api.ultimoIniciar!['metodoPagoId'], isNull);
        expect(pasarela.llamadas.single, startsWith('nueva '));
      },
    );
  });

  group('resultados del pago', () {
    Future<void> hastaPagar(
      WidgetTester tester,
      CheckoutApiFalsa api,
      PasarelaFalsa pasarela,
    ) async {
      await _montar(tester, api: api, pasarela: pasarela);
      await tester.tap(find.text('Continuar como invitado'));
      await tester.pumpAndSettle();
      await tester.tap(_boton('Continuar'));
      await tester.pumpAndSettle();
    }

    testWidgets('cancelar el pago no crea pedido y avisa', (tester) async {
      final api = CheckoutApiFalsa();
      await hastaPagar(tester, api, PasarelaFalsa(const PagoCancelado()));
      await tester.tap(_boton(r'Pagar $330.94'));
      await tester.pumpAndSettle();
      expect(find.text('Cancelaste el pago.'), findsOneWidget);
      expect(api.llamadas.where((l) => l.startsWith('confirmarPago')), isEmpty);
    });

    testWidgets('un pago rechazado muestra el motivo y permite reintentar', (
      tester,
    ) async {
      final api = CheckoutApiFalsa();
      final pasarela = PasarelaFalsa(
        const PagoFallido('Tu tarjeta fue rechazada.'),
      );
      await hastaPagar(tester, api, pasarela);
      await tester.tap(_boton(r'Pagar $330.94'));
      await tester.pumpAndSettle();
      expect(find.text('Tu tarjeta fue rechazada.'), findsOneWidget);

      pasarela.resultado = const PagoExitoso();
      await tester.tap(_boton(r'Pagar $330.94'));
      await tester.pumpAndSettle();
      expect(find.textContaining('confirmado abcdef12'), findsOneWidget);
    });

    testWidgets(
      'si ya se cobró y falla la confirmación no se vuelve a cobrar',
      (tester) async {
        final api = CheckoutApiFalsa(fallaAlConfirmar: 1);
        final pasarela = PasarelaFalsa();
        await hastaPagar(tester, api, pasarela);
        await tester.tap(_boton(r'Pagar $330.94'));
        await tester.pumpAndSettle();
        expect(find.textContaining('Tu pago se realizó'), findsOneWidget);
        expect(_boton('Confirmar pedido'), findsOneWidget);

        await tester.tap(_boton('Confirmar pedido'));
        await tester.pumpAndSettle();
        expect(pasarela.llamadas.length, 1, reason: 'no debe cobrar otra vez');
        expect(
          api.llamadas.where((l) => l.startsWith('confirmarPago')).length,
          2,
        );
        expect(find.textContaining('confirmado abcdef12'), findsOneWidget);
      },
    );
  });

  group('confirmación', () {
    Future<void> montarConfirmacion(
      WidgetTester tester, {
      required bool conSesion,
    }) async {
      final almacen = _Tokens();
      await tester.pumpWidget(
        ProviderScope(
          retry: sinReintentos,
          overrides: [tokenStorageProvider.overrideWithValue(almacen)],
          child: MaterialApp(
            theme: AppTheme.claro,
            home: const PedidoConfirmadoPage(
              pedidoId: 'abcdef12-3456-7890-abcd-ef1234567890',
            ),
          ),
        ),
      );
      if (conSesion) {
        await ProviderScope.containerOf(
          tester.element(find.byType(PedidoConfirmadoPage)),
        ).read(sesionProvider.notifier).iniciar('t');
      }
      await tester.pumpAndSettle();
    }

    testWidgets(
      'muestra el número de orden y propone crear cuenta al invitado',
      (tester) async {
        await montarConfirmacion(tester, conSesion: false);
        expect(find.text('¡Gracias por tu compra!'), findsOneWidget);
        expect(find.text('#ABCDEF12'), findsOneWidget);
        expect(find.text('Crear mi cuenta'), findsOneWidget);
      },
    );

    testWidgets('el cliente no ve la invitación a crear cuenta', (
      tester,
    ) async {
      await montarConfirmacion(tester, conSesion: true);
      expect(find.text('#ABCDEF12'), findsOneWidget);
      expect(find.text('Crear mi cuenta'), findsNothing);
    });
  });
}
