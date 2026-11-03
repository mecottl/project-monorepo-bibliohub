import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/config/riverpod.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final contenedor = ProviderContainer(retry: sinReintentos);
  runApp(
    UncontrolledProviderScope(
      container: contenedor,
      child: const BiblioHubApp(),
    ),
  );
}
