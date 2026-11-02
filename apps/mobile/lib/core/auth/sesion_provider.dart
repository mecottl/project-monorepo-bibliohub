import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/env.dart';
import '../http/api_client.dart';
import 'token_storage.dart';

final tokenStorageProvider = Provider<TokenStorage>(
  (ref) => SecureTokenStorage(),
);

/// `true` mientras hay una sesión guardada. El router y las pantallas lo observan.
final sesionProvider = NotifierProvider<SesionNotifier, bool>(
  SesionNotifier.new,
);

class SesionNotifier extends Notifier<bool> {
  @override
  bool build() => false;

  /// Al abrir la app: ¿quedó una sesión guardada?
  Future<void> restaurar() async {
    state = await ref.read(tokenStorageProvider).leer() != null;
  }

  Future<void> iniciar(String token) async {
    await ref.read(tokenStorageProvider).guardar(token);
    state = true;
  }

  Future<void> cerrar() async {
    await ref.read(tokenStorageProvider).borrar();
    state = false;
  }
}

final dioProvider = Provider<Dio>((ref) {
  return crearDio(
    baseUrl: Env.apiBaseUrl,
    tokens: ref.watch(tokenStorageProvider),
    alExpirarSesion: () => ref.read(sesionProvider.notifier).cerrar(),
  );
});
