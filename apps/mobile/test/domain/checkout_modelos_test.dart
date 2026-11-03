import 'package:bibliohub/core/router/app_router.dart';
import 'package:bibliohub/domain/pedidos/checkout.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('el id del pago sale del clientSecret', () {
    const cobro = CobroIniciado(
      clientSecret: 'pi_3Abc123_secret_XyZ',
      totales: TotalesCheckout(
        subtotal: 1,
        descuentoPuntos: 0,
        costoEnvio: 0,
        total: 1,
        puntosGanados: 0,
      ),
    );
    expect(cobro.paymentIntentId, 'pi_3Abc123');
  });

  test('número de orden: 8 caracteres del id, en mayúsculas', () {
    expect(numeroDeOrden('4c6b8619-aaaa-bbbb-cccc-123456789012'), '4C6B8619');
  });

  test('los totales vienen del servidor tal cual', () {
    final t = TotalesCheckout.fromJson({
      'subtotal': 330.94,
      'descuentoPuntos': 20,
      'costoEnvio': 80,
      'total': 390.94,
      'puntosGanados': 33,
    });
    expect(t.total, 390.94);
    expect(t.descuentoPuntos, 20.0);
    expect(t.puntosGanados, 33);
  });

  test('la dirección nueva no envía los campos opcionales vacíos', () {
    const d = NuevaDireccion(
      calle: ' Calle 1 ',
      ciudad: 'Mérida',
      estado: 'Yucatán',
      codigoPostal: '97000',
    );
    expect(d.aJson(), {
      'calle': 'Calle 1',
      'ciudad': 'Mérida',
      'estado': 'Yucatán',
      'codigoPostal': '97000',
    });
  });

  test('la dirección se resume en una línea', () {
    final d = Direccion.fromJson({
      'id': 'd1',
      'alias': 'Casa',
      'calle': 'Calle 1',
      'colonia': 'Centro',
      'ciudad': 'Mérida',
      'estado': 'Yucatán',
      'codigoPostal': '97000',
      'esPrincipal': true,
    });
    expect(d.resumen, 'Calle 1, Centro, Mérida, Yucatán, CP 97000');
    expect(d.esPrincipal, isTrue);
  });

  test('la tarjeta guardada se muestra con marca, últimos 4 y vencimiento', () {
    final t = TarjetaGuardada.fromJson({
      'id': 'pm_1',
      'marca': 'visa',
      'ultimos4': '4242',
      'expMes': 2,
      'expAnio': 2034,
      'predeterminada': true,
    });
    expect(t.etiqueta, 'Visa •••• 4242');
    expect(t.vence, '02/34');
  });

  group('regreso tras iniciar sesión', () {
    test('con sesión, /login lleva a la ruta de volver', () {
      expect(
        redirigir('/login?volver=/checkout', haySesion: true),
        '/checkout',
      );
    });

    test('sin ruta de volver o con una externa, al inicio', () {
      expect(redirigir('/login', haySesion: true), '/');
      expect(redirigir('/login?volver=//malo.com', haySesion: true), '/');
      expect(redirigir('/login?volver=https://malo.com', haySesion: true), '/');
    });

    test('sin sesión no se redirige', () {
      expect(redirigir('/login?volver=/checkout', haySesion: false), isNull);
    });
  });
}
