import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/inicio/inicio_page.dart';
import '../auth/sesion_provider.dart';

/// Rutas que exigen sesión. Cada issue que agrega una pantalla de cliente
/// (pedidos, cuenta, lista de deseos…) suma aquí su prefijo.
const rutasProtegidas = <String>['/cuenta', '/pedidos', '/lista-deseos'];

/// `null` deja pasar; si no, la ruta a la que hay que mandar al usuario.
@visibleForTesting
String? redirigir(String ubicacion, {required bool haySesion}) {
  final protegida = rutasProtegidas.any(
    (r) => ubicacion == r || ubicacion.startsWith('$r/'),
  );
  return protegida && !haySesion ? '/login' : null;
}

final routerProvider = Provider<GoRouter>((ref) {
  final cambioDeSesion = ValueNotifier<bool>(ref.read(sesionProvider));
  ref.listen<bool>(sesionProvider, (_, hay) => cambioDeSesion.value = hay);
  ref.onDispose(cambioDeSesion.dispose);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: cambioDeSesion,
    redirect: (context, estado) =>
        redirigir(estado.matchedLocation, haySesion: ref.read(sesionProvider)),
    routes: [
      GoRoute(path: '/', builder: (context, estado) => const InicioPage()),
    ],
  );
});
