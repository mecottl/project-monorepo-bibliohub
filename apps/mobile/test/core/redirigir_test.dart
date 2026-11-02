import 'package:bibliohub/core/router/app_router.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('rutas públicas pasan con o sin sesión', () {
    expect(redirigir('/', haySesion: false), isNull);
    expect(redirigir('/libro/123', haySesion: false), isNull);
  });

  test('rutas protegidas sin sesión mandan al login', () {
    expect(redirigir('/cuenta', haySesion: false), '/login');
    expect(redirigir('/cuenta/perfil', haySesion: false), '/login');
    expect(redirigir('/pedidos/abc', haySesion: false), '/login');
  });

  test('rutas protegidas con sesión pasan', () {
    expect(redirigir('/cuenta/perfil', haySesion: true), isNull);
  });

  test('un prefijo parecido no cuenta como ruta protegida', () {
    expect(redirigir('/cuentas', haySesion: false), isNull);
  });
}
