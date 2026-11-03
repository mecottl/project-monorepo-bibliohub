import 'package:bibliohub/core/config/riverpod.dart';
import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/core/theme/app_theme.dart';
import 'package:bibliohub/domain/pedidos/pedido.dart';
import 'package:bibliohub/domain/pedidos/pedidos_service.dart';
import 'package:bibliohub/features/pedidos/pedido_detalle_page.dart';
import 'package:bibliohub/features/pedidos/pedidos_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';

import '../support/pedidos_falsos.dart';

Future<void> _montar(
  WidgetTester tester,
  Widget pagina,
  PedidosApiFalsa api,
) async {
  tester.view.physicalSize = const Size(1080, 3000);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: sinReintentos,
      overrides: [pedidosApiProvider.overrideWithValue(api)],
      child: MaterialApp(theme: AppTheme.claro, home: pagina),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  group('lista de pedidos', () {
    testWidgets(
      'junta pedidos en línea y compras en tienda, del más reciente al más antiguo',
      (tester) async {
        final api = PedidosApiFalsa(
          online: [pedidoOnline()],
          tienda: [
            Pedido.fromJson(jsonCompraTienda(), origen: OrigenPedido.tienda),
          ],
        );
        await _montar(tester, const PedidosPage(), api);
        expect(find.text('Pedido #ABCDEF12'), findsOneWidget);
        expect(find.text('Compra en tienda #FEDCBA98'), findsOneWidget);
        expect(find.text('En preparación'), findsOneWidget);
        // El más reciente (en línea, 3 nov) va antes que la compra de octubre.
        expect(
          tester.getTopLeft(find.text('Pedido #ABCDEF12')).dy,
          lessThan(
            tester.getTopLeft(find.text('Compra en tienda #FEDCBA98')).dy,
          ),
        );
      },
    );

    testWidgets('un pedido en curso muestra su avance', (tester) async {
      await _montar(
        tester,
        const PedidosPage(),
        PedidosApiFalsa(online: [pedidoOnline(estado: 'listo')]),
      );
      expect(find.text('Paso 3 de 4: Listo'), findsOneWidget);
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
    });

    testWidgets('uno entregado o una compra en tienda no muestran avance', (
      tester,
    ) async {
      await _montar(
        tester,
        const PedidosPage(),
        PedidosApiFalsa(
          online: [pedidoOnline(estado: 'entregado')],
          tienda: [
            Pedido.fromJson(jsonCompraTienda(), origen: OrigenPedido.tienda),
          ],
        ),
      );
      expect(find.byType(LinearProgressIndicator), findsNothing);
      expect(find.text('Entregado'), findsOneWidget);
    });

    testWidgets('si falla la tienda física igual se ve el historial en línea', (
      tester,
    ) async {
      await _montar(
        tester,
        const PedidosPage(),
        PedidosApiFalsa(online: [pedidoOnline()], fallaTienda: true),
      );
      expect(find.text('Pedido #ABCDEF12'), findsOneWidget);
    });

    testWidgets('sin pedidos ofrece explorar el catálogo', (tester) async {
      await _montar(tester, const PedidosPage(), PedidosApiFalsa());
      expect(find.text('Aún no tienes pedidos'), findsOneWidget);
      expect(find.text('Explorar el catálogo'), findsOneWidget);
    });
  });

  group('detalle', () {
    testWidgets(
      'muestra la línea de tiempo con completados, en curso y pendientes',
      (tester) async {
        final p = pedidoOnline(estado: 'en_preparacion');
        await _montar(
          tester,
          PedidoDetallePage(origen: OrigenPedido.online, id: p.id),
          PedidosApiFalsa(online: [p]),
        );
        expect(find.text('Pedido #ABCDEF12'), findsOneWidget);
        expect(find.text('Seguimiento'), findsOneWidget);
        expect(find.text('Completado'), findsOneWidget); // Recibido
        expect(find.text('En curso'), findsOneWidget); // En preparación
        expect(find.text('Pendiente'), findsNWidgets(2)); // Listo y Entregado
        expect(find.text('Enviado'), findsNothing); // recoger en tienda
      },
    );

    testWidgets(
      'un envío incluye "Enviado", la dirección y el costo de envío',
      (tester) async {
        final p = Pedido.fromJson(
          jsonPedidoOnline(
            tipoEntrega: 'envio_a_domicilio',
            conDireccion: true,
          ),
          origen: OrigenPedido.online,
        );
        await _montar(
          tester,
          PedidoDetallePage(origen: OrigenPedido.online, id: p.id),
          PedidosApiFalsa(online: [p]),
        );
        expect(find.text('Enviado'), findsOneWidget);
        expect(
          find.text('Calle 5 de Mayo 10, Centro, Mérida, Yucatán, CP 97000'),
          findsOneWidget,
        );
        expect(find.text(r'$80.00'), findsOneWidget);
        expect(find.text(r'$390.94'), findsOneWidget);
      },
    );

    testWidgets('un pedido entregado tiene todos los pasos completados', (
      tester,
    ) async {
      final p = pedidoOnline(estado: 'entregado');
      await _montar(
        tester,
        PedidoDetallePage(origen: OrigenPedido.online, id: p.id),
        PedidosApiFalsa(online: [p]),
      );
      expect(find.text('Completado'), findsNWidgets(4));
      expect(find.text('En curso'), findsNothing);
    });

    testWidgets('un pedido cancelado lo dice y no muestra la línea de tiempo', (
      tester,
    ) async {
      final p = pedidoOnline(estado: 'cancelado');
      await _montar(
        tester,
        PedidoDetallePage(origen: OrigenPedido.online, id: p.id),
        PedidosApiFalsa(online: [p]),
      );
      expect(find.text('Este pedido fue cancelado.'), findsOneWidget);
      expect(find.text('Seguimiento'), findsNothing);
    });

    testWidgets(
      'una compra en tienda muestra el medio de pago y no tiene seguimiento',
      (tester) async {
        final t = Pedido.fromJson(
          jsonCompraTienda(),
          origen: OrigenPedido.tienda,
        );
        await _montar(
          tester,
          PedidoDetallePage(origen: OrigenPedido.tienda, id: t.id),
          PedidosApiFalsa(tienda: [t]),
        );
        expect(find.text('Compra #FEDCBA98'), findsOneWidget);
        expect(find.text('Seguimiento'), findsNothing);
        expect(find.text('Pagado · Efectivo'), findsOneWidget);
        expect(find.text('Con esta compra ganaste 20 puntos'), findsOneWidget);
      },
    );

    testWidgets('un pedido que no existe lo avisa', (tester) async {
      await _montar(
        tester,
        const PedidoDetallePage(origen: OrigenPedido.online, id: 'x'),
        PedidosApiFalsa(
          detalleFalla: const ApiException(
            'Pedido no encontrado',
            statusCode: 404,
          ),
        ),
      );
      expect(find.text('No encontramos este pedido.'), findsOneWidget);
    });
  });
}
