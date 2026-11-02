import 'package:flutter/foundation.dart';

/// Configuración por entorno. La URL de la API se pasa al compilar:
/// `flutter run --dart-define=API_BASE_URL=https://mi-servidor/api`.
class Env {
  static const _apiBaseUrl = String.fromEnvironment('API_BASE_URL');

  /// Sin `--dart-define` apunta al backend local; en el emulador de Android el
  /// `localhost` del equipo es 10.0.2.2.
  static String get apiBaseUrl {
    if (_apiBaseUrl.isNotEmpty) return _apiBaseUrl;
    final emuladorAndroid =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
    return emuladorAndroid
        ? 'http://10.0.2.2:2077/api'
        : 'http://localhost:2077/api';
  }
}
