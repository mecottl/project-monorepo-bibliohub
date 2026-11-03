import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/pedidos/checkout.dart';
import 'package:bibliohub/domain/cuenta/cuenta_service.dart';
import 'package:bibliohub/domain/pedidos/checkout_service.dart';
import 'package:bibliohub/domain/pedidos/pasarela_pago.dart';
import 'package:bibliohub/features/cuenta/cuenta_page.dart';
import 'package:bibliohub/features/cuenta/direcciones_page.dart';
import 'package:bibliohub/features/cuenta/password_page.dart';
import 'package:bibliohub/features/cuenta/perfil_page.dart';
import 'package:bibliohub/features/cuenta/puntos_page.dart';
import 'package:bibliohub/features/cuenta/tarjetas_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import '../support/checkout_falso.dart';
import '../support/cuenta_falsa.dart';

Future<void> _montar(
  WidgetTester tester,
  Widget pagina, {
  CuentaApiFalsa? cuenta,
  CheckoutApiFalsa? checkout,
  PasarelaFalsa? pasarela,
}) async {
  tester.view.physicalSize = const Size(1080, 3900);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: sinReintentos,
      overrides: [
        cuentaApiProvider.overrideWithValue(cuenta ?? CuentaApiFalsa()),
        checkoutApiProvider.overrideWithValue(checkout ?? CheckoutApiFalsa()),
        pasarelaPagoProvider.overrideWithValue(pasarela ?? PasarelaFalsa()),
      ],
      child: MaterialApp(theme: AppTheme.claro, home: pagina),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('inicio de Mi cuenta', () {
    testWidgets('muestra quién es el cliente, sus puntos y los accesos', (
      tester,
    ) async {
      await _montar(tester, const CuentaPage());
      expect(find.text('María López'), findsOneWidget);
      expect(find.text('5500000088'), findsOneWidget);
      expect(find.text('maria@ejemplo.com'), findsOneWidget);
      expect(find.text('33'), findsOneWidget);
      for (final t in [
        'Datos personales',
        'Mis puntos',
        'Direcciones',
        'Tarjetas guardadas',
        'Cambiar contraseña',
        'Cerrar sesión',
      ]) {
        expect(find.text(t), findsOneWidget, reason: t);
      }
    });

    testWidgets('cerrar sesión en todos pide confirmación', (tester) async {
      await _montar(tester, const CuentaPage());
      await tester.ensureVisible(
        find.text('Cerrar sesión en todos los dispositivos'),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Cerrar sesión en todos los dispositivos'));
      await tester.pumpAndSettle();
      expect(
        find.text('¿Cerrar sesión en todos los dispositivos?'),
        findsOneWidget,
      );
      await tester.tap(find.text('Cancelar'));
      await tester.pumpAndSettle();
      expect(find.byType(AlertDialog), findsNothing);
    });
  });

  group('datos personales', () {
    testWidgets(
      'precarga los datos, el teléfono no se edita y guardar espera cambios',
      (tester) async {
        await _montar(tester, const PerfilPage());
        expect(find.text('María López'), findsOneWidget);
        expect(find.text('5500000088'), findsOneWidget);
        expect(
          tester
              .widget<TextFormField>(
                find.widgetWithText(TextFormField, 'Teléfono'),
              )
              .enabled,
          isFalse,
        );
        expect(
          tester
              .widget<FilledButton>(
                find.widgetWithText(FilledButton, 'Guardar cambios'),
              )
              .onPressed,
          isNull,
        );
      },
    );

    testWidgets('solo envía lo que cambió', (tester) async {
      final cuenta = CuentaApiFalsa();
      await _montar(tester, const PerfilPage(), cuenta: cuenta);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Nombre'),
        'María Pérez',
      );
      await tester.pump();
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar cambios'));
      await tester.pumpAndSettle();
      expect(cuenta.ultimoPerfil, {'nombre': 'María Pérez', 'email': null});
    });

    testWidgets('un correo inválido no se envía', (tester) async {
      final cuenta = CuentaApiFalsa();
      await _montar(tester, const PerfilPage(), cuenta: cuenta);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Correo'),
        'no-es-correo',
      );
      await tester.pump();
      await tester.tap(find.widgetWithText(FilledButton, 'Guardar cambios'));
      await tester.pumpAndSettle();
      expect(find.text('Escribe un correo válido'), findsOneWidget);
      expect(cuenta.llamadas, isEmpty);
    });
  });

  group('puntos', () {
    testWidgets('saldo, reglas e historial con signo', (tester) async {
      await _montar(tester, const PuntosPage());
      expect(find.text('33'), findsOneWidget);
      expect(
        find.textContaining(r'Cada punto descuenta $1.00'),
        findsOneWidget,
      );
      expect(find.textContaining(r'1 punto por cada $10.00'), findsOneWidget);
      expect(find.text('+31'), findsOneWidget);
      expect(find.text('−20'), findsOneWidget);
      expect(find.text('Puntos ganados por compra en línea'), findsOneWidget);
      expect(find.text('Canje en pedido en línea'), findsOneWidget);
      expect(find.text('03/11/2026'), findsWidgets);
    });
  });

  group('contraseña', () {
    testWidgets('valida que sea segura y que coincidan', (tester) async {
      final cuenta = CuentaApiFalsa();
      await _montar(tester, const PasswordPage(), cuenta: cuenta);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña actual'),
        'Vieja#2026',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña nueva'),
        'password123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Repite la contraseña nueva'),
        'otra',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Cambiar contraseña'));
      await tester.pumpAndSettle();
      expect(find.text('La contraseña es demasiado común'), findsOneWidget);
      expect(find.text('Las contraseñas no coinciden'), findsOneWidget);
      expect(cuenta.llamadas, isEmpty);
    });

    testWidgets('cambia la contraseña con datos válidos', (tester) async {
      final cuenta = CuentaApiFalsa();
      await _montar(tester, const PasswordPage(), cuenta: cuenta);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña actual'),
        'Vieja#2026',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña nueva'),
        'Nueva#2026x',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Repite la contraseña nueva'),
        'Nueva#2026x',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Cambiar contraseña'));
      await tester.pumpAndSettle();
      expect(cuenta.llamadas, ['cambiarPassword Vieja#2026 Nueva#2026x']);
    });

    testWidgets('si la actual es incorrecta muestra el error del servidor', (
      tester,
    ) async {
      final cuenta = CuentaApiFalsa(passwordIncorrecta: true);
      await _montar(tester, const PasswordPage(), cuenta: cuenta);
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña actual'),
        'mala',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Contraseña nueva'),
        'Nueva#2026x',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Repite la contraseña nueva'),
        'Nueva#2026x',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Cambiar contraseña'));
      await tester.pumpAndSettle();
      expect(find.text('La contraseña actual no es correcta'), findsOneWidget);
    });
  });

  group('direcciones', () {
    CheckoutApiFalsa conDirecciones() => CheckoutApiFalsa(
      direccionesLista: [
        direccionPrueba,
        const Direccion(
          id: 'd2',
          alias: 'Trabajo',
          calle: 'Av. Reforma 20',
          ciudad: 'CDMX',
          estado: 'CDMX',
          codigoPostal: '06600',
        ),
      ],
    );

    testWidgets('lista las direcciones y marca la principal', (tester) async {
      await _montar(
        tester,
        const DireccionesPage(),
        checkout: conDirecciones(),
      );
      expect(find.text('Casa'), findsOneWidget);
      expect(find.text('Trabajo'), findsOneWidget);
      expect(find.text('Principal'), findsOneWidget);
    });

    testWidgets('sin direcciones lo dice y ofrece agregar', (tester) async {
      await _montar(tester, const DireccionesPage());
      expect(find.text('Aún no tienes direcciones guardadas.'), findsOneWidget);
      expect(find.text('Agregar una dirección'), findsOneWidget);
    });

    testWidgets('hacer principal una dirección', (tester) async {
      final api = conDirecciones();
      await _montar(tester, const DireccionesPage(), checkout: api);
      await tester.tap(find.byTooltip('Opciones de Trabajo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hacer principal'));
      await tester.pumpAndSettle();
      expect(api.llamadas, contains('actualizarDireccion d2 null true'));
    });

    testWidgets('eliminar pide confirmación', (tester) async {
      final api = conDirecciones();
      await _montar(tester, const DireccionesPage(), checkout: api);
      await tester.tap(find.byTooltip('Opciones de Trabajo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Eliminar'));
      await tester.pumpAndSettle();
      expect(find.text('¿Eliminar esta dirección?'), findsOneWidget);
      await tester.tap(find.text('Cancelar'));
      await tester.pumpAndSettle();
      expect(api.llamadas.where((l) => l.startsWith('eliminar')), isEmpty);

      await tester.tap(find.byTooltip('Opciones de Trabajo'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Eliminar'));
      await tester.pumpAndSettle();
      await tester.tap(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.text('Eliminar'),
        ),
      );
      await tester.pumpAndSettle();
      expect(api.llamadas, contains('eliminarDireccion d2'));
    });

    testWidgets('editar abre el formulario con los datos actuales', (
      tester,
    ) async {
      final api = conDirecciones();
      await _montar(tester, const DireccionesPage(), checkout: api);
      await tester.tap(find.byTooltip('Opciones de Casa'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Editar'));
      await tester.pumpAndSettle();
      expect(find.text('Editar dirección'), findsOneWidget);
      expect(find.text('Calle 5 de Mayo 10'), findsWidgets);

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Calle y número'),
        'Calle 7 número 3',
      );
      await tester.tap(find.text('Guardar dirección'));
      await tester.pumpAndSettle();
      expect(
        api.llamadas,
        contains('actualizarDireccion d1 Calle 7 número 3 null'),
      );
    });

    testWidgets('agregar una dirección nueva', (tester) async {
      final api = CheckoutApiFalsa();
      await _montar(tester, const DireccionesPage(), checkout: api);
      await tester.tap(find.text('Agregar una dirección'));
      await tester.pumpAndSettle();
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
      await tester.tap(find.text('Guardar dirección'));
      await tester.pumpAndSettle();
      expect(api.llamadas, contains('crearDireccion'));
    });
  });

  group('tarjetas', () {
    testWidgets('lista las tarjetas con la predeterminada marcada', (
      tester,
    ) async {
      await _montar(
        tester,
        const TarjetasPage(),
        checkout: CheckoutApiFalsa(tarjetasLista: [tarjetaPrueba]),
      );
      expect(find.text('Visa •••• 4242'), findsOneWidget);
      expect(find.text('Vence 12/34'), findsOneWidget);
      expect(find.text('Predeterminada'), findsOneWidget);
    });

    testWidgets('hacer predeterminada y eliminar (con confirmación)', (
      tester,
    ) async {
      final cuenta = CuentaApiFalsa();
      const otra = TarjetaGuardada(
        id: 'pm_2',
        marca: 'mastercard',
        ultimos4: '4444',
        expMes: 1,
        expAnio: 2030,
        predeterminada: false,
      );
      await _montar(
        tester,
        const TarjetasPage(),
        cuenta: cuenta,
        checkout: CheckoutApiFalsa(tarjetasLista: [tarjetaPrueba, otra]),
      );
      await tester.tap(find.byTooltip('Opciones de Mastercard •••• 4444'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hacer predeterminada'));
      await tester.pumpAndSettle();
      expect(cuenta.llamadas, contains('predeterminada pm_2'));

      await tester.tap(find.byTooltip('Opciones de Mastercard •••• 4444'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Eliminar'));
      await tester.pumpAndSettle();
      expect(find.text('¿Eliminar esta tarjeta?'), findsOneWidget);
      await tester.tap(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.text('Eliminar'),
        ),
      );
      await tester.pumpAndSettle();
      expect(cuenta.llamadas, contains('eliminarTarjeta pm_2'));
    });

    testWidgets(
      'agregar una tarjeta abre la hoja de Stripe con el SetupIntent',
      (tester) async {
        final cuenta = CuentaApiFalsa();
        final pasarela = PasarelaFalsa();
        await _montar(
          tester,
          const TarjetasPage(),
          cuenta: cuenta,
          pasarela: pasarela,
        );
        await tester.tap(find.text('Agregar una tarjeta'));
        await tester.pumpAndSettle();
        expect(cuenta.llamadas, ['setup']);
        expect(pasarela.llamadas, ['guardar seti_1_secret_abc']);
        expect(find.text('Tarjeta guardada'), findsOneWidget);
      },
    );

    testWidgets(
      'si Stripe rechaza la tarjeta avisa; si se cancela no dice nada',
      (tester) async {
        final pasarela = PasarelaFalsa(
          const PagoFallido('Tu tarjeta fue rechazada.'),
        );
        await _montar(tester, const TarjetasPage(), pasarela: pasarela);
        await tester.tap(find.text('Agregar una tarjeta'));
        await tester.pumpAndSettle();
        expect(find.text('Tu tarjeta fue rechazada.'), findsOneWidget);

        pasarela.resultado = const PagoCancelado();
        ScaffoldMessenger.of(
          tester.element(find.byType(TarjetasPage)),
        ).hideCurrentSnackBar();
        await tester.pumpAndSettle();
        await tester.tap(find.text('Agregar una tarjeta'));
        await tester.pumpAndSettle();
        expect(find.text('Tarjeta guardada'), findsNothing);
        expect(find.text('Tu tarjeta fue rechazada.'), findsNothing);
      },
    );
  });
}
