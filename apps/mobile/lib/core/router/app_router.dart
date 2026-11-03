import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/login_page.dart';
import '../../features/auth/recuperar_page.dart';
import '../../features/auth/registro_page.dart';
import '../../features/auth/restablecer_page.dart';
import '../../domain/pedidos/pedido.dart';
import '../../features/carrito/carrito_page.dart';
import '../../features/checkout/checkout_page.dart';
import '../../features/cuenta/cuenta_page.dart';
import '../../features/cuenta/direcciones_page.dart';
import '../../features/cuenta/password_page.dart';
import '../../features/cuenta/perfil_page.dart';
import '../../features/cuenta/puntos_page.dart';
import '../../features/cuenta/tarjetas_page.dart';
import '../../features/deseos/lista_deseos_page.dart';
import '../../features/pedidos/pedido_detalle_page.dart';
import '../../features/pedidos/pedidos_page.dart';
import '../../features/checkout/pedido_confirmado_page.dart';
import '../../features/catalogo/catalogo_page.dart';
import '../../features/catalogo/libro_detalle_page.dart';
import '../../features/inicio/inicio_page.dart';
import '../../features/shell/shell_page.dart';
import '../../features/splash/splash_page.dart';
import '../auth/sesion_provider.dart';

/// Rutas que exigen sesión. Cada issue que agrega una pantalla de cliente
/// (pedidos, cuenta, lista de deseos…) suma aquí su prefijo.
const rutasProtegidas = <String>['/cuenta', '/pedidos', '/lista-deseos'];

/// Pantallas de acceso: con sesión abierta no tienen sentido y llevan al inicio.
const rutasDeAcceso = <String>['/login', '/registro', '/recuperar'];

/// `null` deja pasar; si no, la ruta a la que hay que mandar al usuario.
@visibleForTesting
String? redirigir(String ubicacion, {required bool haySesion}) {
  final uri = Uri.parse(ubicacion);
  final ruta = uri.path;
  final protegida = rutasProtegidas.any(
    (r) => ruta == r || ruta.startsWith('$r/'),
  );
  if (protegida && !haySesion) {
    // Tras iniciar sesión regresa a donde iba.
    return Uri(
      path: '/login',
      queryParameters: {'volver': ubicacion},
    ).toString();
  }
  if (haySesion && rutasDeAcceso.contains(ruta)) {
    // Quien venía de otra pantalla (p. ej. el pago) regresa a ella.
    final volver = uri.queryParameters['volver'];
    final valido =
        volver != null && volver.startsWith('/') && !volver.startsWith('//');
    return valido ? volver : '/';
  }
  return null;
}

final routerProvider = Provider<GoRouter>((ref) {
  final cambioDeSesion = ValueNotifier<bool>(ref.read(sesionProvider));
  ref.listen<bool>(sesionProvider, (_, hay) => cambioDeSesion.value = hay);
  ref.onDispose(cambioDeSesion.dispose);

  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: cambioDeSesion,
    redirect: (context, estado) =>
        redirigir(estado.uri.toString(), haySesion: ref.read(sesionProvider)),
    routes: [
      GoRoute(
        path: '/splash',
        pageBuilder: (context, estado) => CustomTransitionPage<void>(
          key: estado.pageKey,
          child: const SplashPage(),
          transitionsBuilder: (context, animacion, _, hijo) =>
              FadeTransition(opacity: animacion, child: hijo),
        ),
      ),
      StatefulShellRoute.indexedStack(
        // Fundido desde la pantalla de carga (y al volver del login).
        pageBuilder: (context, estado, navegacion) =>
            CustomTransitionPage<void>(
              key: estado.pageKey,
              child: ShellPage(navegacion: navegacion),
              transitionsBuilder: (context, animacion, _, hijo) =>
                  FadeTransition(opacity: animacion, child: hijo),
            ),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/',
                builder: (context, estado) => const InicioPage(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/catalogo',
                builder: (context, estado) => CatalogoPage(
                  busqueda: estado.uri.queryParameters['q'] ?? '',
                  categoriaId: estado.uri.queryParameters['categoria'],
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/carrito',
                builder: (context, estado) => const CarritoPage(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/cuenta',
                builder: (context, estado) => const CuentaPage(),
                routes: [
                  GoRoute(
                    path: 'pedidos',
                    builder: (context, estado) => const PedidosPage(),
                    routes: [
                      GoRoute(
                        path: ':origen/:id',
                        builder: (context, estado) => PedidoDetallePage(
                          origen: estado.pathParameters['origen'] == 'tienda'
                              ? OrigenPedido.tienda
                              : OrigenPedido.online,
                          id: estado.pathParameters['id']!,
                        ),
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'deseos',
                    builder: (context, estado) => const ListaDeseosPage(),
                  ),
                  GoRoute(
                    path: 'perfil',
                    builder: (context, estado) => const PerfilPage(),
                  ),
                  GoRoute(
                    path: 'puntos',
                    builder: (context, estado) => const PuntosPage(),
                  ),
                  GoRoute(
                    path: 'direcciones',
                    builder: (context, estado) => const DireccionesPage(),
                  ),
                  GoRoute(
                    path: 'tarjetas',
                    builder: (context, estado) => const TarjetasPage(),
                  ),
                  GoRoute(
                    path: 'password',
                    builder: (context, estado) => const PasswordPage(),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/libro/:id',
        builder: (context, estado) =>
            LibroDetallePage(id: estado.pathParameters['id']!),
      ),
      GoRoute(
        path: '/checkout',
        builder: (context, estado) => const CheckoutPage(),
      ),
      GoRoute(
        path: '/pedido-confirmado',
        builder: (context, estado) =>
            PedidoConfirmadoPage(pedidoId: estado.uri.queryParameters['id']),
      ),
      GoRoute(
        path: '/login',
        builder: (context, estado) =>
            LoginPage(volverA: estado.uri.queryParameters['volver']),
      ),
      GoRoute(
        path: '/registro',
        builder: (context, estado) => const RegistroPage(),
      ),
      GoRoute(
        path: '/recuperar',
        builder: (context, estado) => const RecuperarPage(),
      ),
      GoRoute(
        path: '/restablecer',
        builder: (context, estado) =>
            RestablecerPage(token: estado.uri.queryParameters['token'] ?? ''),
      ),
    ],
  );
});
