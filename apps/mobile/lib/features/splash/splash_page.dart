import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/catalogo/catalogo_service.dart';

/// Pantalla de carga inicial: sin botón, se muestra solo mientras la app arranca
/// (restaura la sesión y precarga el inicio) y pasa sola al inicio.
///
/// Dura al menos [minima] para no parpadear cuando todo carga al instante y como
/// mucho [maxima]: si la API no responde, el inicio se abre igual y muestra su error
/// con "Reintentar" en vez de dejar la app atascada aquí.
class SplashPage extends ConsumerStatefulWidget {
  const SplashPage({
    super.key,
    this.minima = const Duration(milliseconds: 600),
    this.maxima = const Duration(seconds: 5),
  });

  final Duration minima;
  final Duration maxima;

  @override
  ConsumerState<SplashPage> createState() => _SplashPageState();
}

class _SplashPageState extends ConsumerState<SplashPage> {
  @override
  void initState() {
    super.initState();
    _arrancar();
  }

  Future<void> _arrancar() async {
    try {
      await Future.wait<void>([
        ref.read(sesionProvider.notifier).restaurar(),
        Future<void>.delayed(widget.minima),
        _precargar(),
      ]).timeout(widget.maxima);
    } catch (_) {
      // Un fallo al arrancar no debe dejar la app aquí: el inicio muestra sus errores.
    }
    if (mounted) context.go('/');
  }

  /// Las dos listas del inicio; cualquier error se ignora (el inicio lo reintenta).
  Future<void> _precargar() => Future.wait<void>([
    ref.read(categoriasProvider.future).then<void>((_) {}, onError: (_) {}),
    ref.read(destacadosProvider.future).then<void>((_) {}, onError: (_) {}),
  ]);

  @override
  Widget build(BuildContext context) {
    // Mantiene vivas las listas precargadas hasta que el inicio las tome.
    ref.watch(categoriasProvider);
    ref.watch(destacadosProvider);

    final tema = Theme.of(context);
    final c = context.colores;
    final oscuro = tema.brightness == Brightness.dark;
    final sinAnimacion = MediaQuery.disableAnimationsOf(context);
    final logo = oscuro
        ? 'assets/images/logo_blanco.png'
        : 'assets/images/logo.png';

    Widget texto = Padding(
      padding: const EdgeInsets.symmetric(horizontal: 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            'BiblioHub',
            style: tema.textTheme.headlineSmall?.copyWith(color: c.negroSuave),
          ),
          const SizedBox(height: 12),
          Text(
            'Tu próxima historia empieza aquí',
            textAlign: TextAlign.center,
            style: tema.textTheme.titleMedium?.copyWith(color: c.grisOscuro),
          ),
        ],
      ),
    );
    if (!sinAnimacion) {
      // Solo el texto aparece con fundido: el logo ya está donde lo dejó la pantalla nativa.
      texto = TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: const Duration(milliseconds: 500),
        curve: Curves.easeOut,
        builder: (context, valor, hijo) => Opacity(opacity: valor, child: hijo),
        child: texto,
      );
    }

    return Scaffold(
      backgroundColor: c.crema,
      body: Semantics(
        label: 'Cargando BiblioHub',
        liveRegion: true,
        child: Stack(
          children: [
            // El logo ocupa el mismo lugar y tamaño (115 dp, centrado) que en la pantalla
            // nativa, así que al pasar de una a otra no hay salto.
            Center(
              child: Image.asset(
                logo,
                width: 115,
                height: 115,
                excludeFromSemantics: true,
              ),
            ),
            Align(alignment: const Alignment(0, 0.45), child: texto),
          ],
        ),
      ),
    );
  }
}
