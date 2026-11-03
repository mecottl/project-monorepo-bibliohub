import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/auth/sesion_provider.dart';
import '../core/theme/app_colors.dart';
import '../domain/catalogo/libro.dart';
import '../domain/deseos/deseos_service.dart';
import 'dialogos.dart';

/// Agrega o quita un libro de la lista de deseos. A un visitante lo invita a iniciar
/// sesión (y regresa a donde estaba) en lugar de obligarlo.
Future<void> alternarDeseo(
  BuildContext context,
  WidgetRef ref,
  Libro libro,
) async {
  if (!ref.read(sesionProvider)) {
    final router = GoRouter.maybeOf(context);
    final actual = router?.routeInformationProvider.value.uri.toString();
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: const Text('Inicia sesión para guardar tus favoritos'),
          action: SnackBarAction(
            label: 'Iniciar sesión',
            onPressed: () => router?.push(
              Uri(
                path: '/login',
                queryParameters: {'volver': ?actual},
              ).toString(),
            ),
          ),
        ),
      );
    return;
  }
  try {
    final guardado = await ref.read(deseosProvider.notifier).alternar(libro.id);
    if (context.mounted) {
      avisar(
        context,
        guardado
            ? 'Agregado a tu lista de deseos'
            : 'Quitado de tu lista de deseos',
      );
    }
  } catch (e) {
    if (context.mounted) avisar(context, '$e');
  }
}

/// Corazón de favoritos (48 dp táctiles), relleno si el libro está en la lista.
class CorazonDeseo extends ConsumerWidget {
  const CorazonDeseo({
    super.key,
    required this.libro,
    this.sobreImagen = false,
  });

  final Libro libro;

  /// Con fondo semitransparente para leerse encima de una portada.
  final bool sobreImagen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colores;
    final guardado =
        ref.watch(deseosProvider).value?.contains(libro.id) ?? false;
    return IconButton(
      tooltip: guardado
          ? 'Quitar ${libro.titulo} de favoritos'
          : 'Guardar ${libro.titulo} en favoritos',
      isSelected: guardado,
      style: sobreImagen
          ? IconButton.styleFrom(
              backgroundColor: c.superficie.withValues(alpha: 0.85),
            )
          : null,
      icon: const Icon(Icons.favorite_border),
      selectedIcon: Icon(Icons.favorite, color: c.error),
      onPressed: () => alternarDeseo(context, ref, libro),
    );
  }
}
