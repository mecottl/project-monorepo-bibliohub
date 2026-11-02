import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/catalogo/catalogo_service.dart';

/// Pantalla de arranque: confirma que la app habla con la API mostrando las
/// categorías del catálogo. El catálogo completo llega en el issue #89.
class InicioPage extends ConsumerWidget {
  const InicioPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categorias = ref.watch(categoriasProvider);
    final c = context.colores;
    final tema = Theme.of(context);
    final logo = tema.brightness == Brightness.dark
        ? 'assets/images/logo_blanco.png'
        : 'assets/images/logo.png';

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Image.asset(logo, height: 32, excludeFromSemantics: true),
            const SizedBox(width: 10),
            Text('BiblioHub', style: tema.textTheme.titleLarge),
          ],
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(categoriasProvider.future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 32),
          children: [
            Text(
              'CATÁLOGO',
              style: tema.textTheme.labelMedium?.copyWith(
                color: c.moradoTexto,
                letterSpacing: 1.6,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 4),
            Semantics(
              header: true,
              child: Text('Categorías', style: tema.textTheme.headlineMedium),
            ),
            const SizedBox(height: 20),
            categorias.when(
              loading: () => const Padding(
                padding: EdgeInsets.symmetric(vertical: 48),
                child: Center(child: CircularProgressIndicator()),
              ),
              error: (error, _) => _Error(
                mensaje: ApiException.desde(error).message,
                alReintentar: () => ref.invalidate(categoriasProvider),
              ),
              data: (lista) => lista.isEmpty
                  ? Text(
                      'Aún no hay categorías.',
                      style: tema.textTheme.bodyLarge?.copyWith(
                        color: c.grisOscuro,
                      ),
                    )
                  : Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final categoria in lista)
                          Chip(label: Text(categoria.nombre)),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Error extends StatelessWidget {
  const _Error({required this.mensaje, required this.alReintentar});

  final String mensaje;
  final VoidCallback alReintentar;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: c.errorFondo,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(mensaje, style: TextStyle(color: c.errorTexto)),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: alReintentar,
            child: const Text('Reintentar'),
          ),
        ],
      ),
    );
  }
}
