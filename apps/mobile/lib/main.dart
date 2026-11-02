import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'core/auth/sesion_provider.dart';
import 'core/config/riverpod.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final contenedor = ProviderContainer(retry: sinReintentos);
  await contenedor.read(sesionProvider.notifier).restaurar();
  runApp(
    UncontrolledProviderScope(
      container: contenedor,
      child: const BiblioHubApp(),
    ),
  );
}
