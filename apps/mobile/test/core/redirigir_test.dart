import 'package:bibliohub/core/router/app_router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('rutas públicas pasan con o sin sesión', () {
    expect(redirigir('/', haySesion: false), isNull);
    expect(redirigir('/libro/123', haySesion: false), isNull);
  });

  test('rutas protegidas sin sesión mandan al login', () {
    // El login recibe la ruta pedida para regresar a ella al terminar.
    expect(redirigir('/cuenta', haySesion: false), '/login?volver=%2Fcuenta');
    expect(
      redirigir('/cuenta/perfil', haySesion: false),
      '/login?volver=%2Fcuenta%2Fperfil',
    );
    expect(
      redirigir('/pedidos/abc', haySesion: false),
      '/login?volver=%2Fpedidos%2Fabc',
    );
  });

  test('rutas protegidas con sesión pasan', () {
    expect(redirigir('/cuenta/perfil', haySesion: true), isNull);
  });

  test('un prefijo parecido no cuenta como ruta protegida', () {
    expect(redirigir('/cuentas', haySesion: false), isNull);
  });

  test('con sesión, las pantallas de acceso llevan al inicio', () {
    expect(redirigir('/login', haySesion: true), '/');
    expect(redirigir('/registro', haySesion: true), '/');
    expect(redirigir('/login', haySesion: false), isNull);
    expect(redirigir('/restablecer', haySesion: true), isNull);
  });
}
