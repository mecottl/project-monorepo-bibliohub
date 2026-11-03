import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/checkout.dart';
import '../../domain/pedidos/checkout_service.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/direccion_form.dart';
import '../../widgets/error_reintento.dart';

/// Libreta de direcciones de entrega: agregar, editar, hacer principal y eliminar.
class DireccionesPage extends ConsumerWidget {
  const DireccionesPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final direcciones = ref.watch(direccionesProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Direcciones')),
      body: direcciones.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ErrorReintento(
              mensaje: ApiException.desde(e).message,
              alReintentar: () => ref.invalidate(direccionesProvider),
            ),
          ],
        ),
        data: (lista) => RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(direccionesProvider);
            await ref
                .read(direccionesProvider.future)
                .then<void>((_) {}, onError: (_) {});
          },
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
            children: [
              if (lista.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: Text(
                    'Aún no tienes direcciones guardadas.',
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: context.colores.grisOscuro,
                    ),
                  ),
                ),
              for (final d in lista) ...[
                _TarjetaDireccion(direccion: d),
                const SizedBox(height: 12),
              ],
              OutlinedButton.icon(
                onPressed: () => _agregar(context, ref),
                icon: const Icon(Icons.add),
                label: const Text('Agregar una dirección'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _agregar(BuildContext context, WidgetRef ref) async {
    final nueva = await pedirDireccion(context);
    if (nueva == null || !context.mounted) return;
    try {
      await ref.read(checkoutApiProvider).crearDireccion(nueva);
      ref.invalidate(direccionesProvider);
      if (context.mounted) avisar(context, 'Dirección guardada');
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
    }
  }
}

enum _Accion { editar, principal, eliminar }

class _TarjetaDireccion extends ConsumerWidget {
  const _TarjetaDireccion({required this.direccion});

  final Direccion direccion;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return Material(
      color: c.superficie,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: c.beige),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 4, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.location_on_outlined, color: c.acentoTexto),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    direccion.alias,
                    style: tema.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    direccion.resumen,
                    style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                  ),
                  if (direccion.referencias != null &&
                      direccion.referencias!.trim().isNotEmpty)
                    Text(
                      direccion.referencias!,
                      style: tema.bodySmall?.copyWith(color: c.grisClaro),
                    ),
                  if (direccion.esPrincipal)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: c.beige,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text('Principal', style: tema.labelSmall),
                      ),
                    ),
                ],
              ),
            ),
            PopupMenuButton<_Accion>(
              tooltip: 'Opciones de ${direccion.alias}',
              onSelected: (a) => _ejecutar(context, ref, a),
              itemBuilder: (_) => [
                const PopupMenuItem(
                  value: _Accion.editar,
                  child: Text('Editar'),
                ),
                if (!direccion.esPrincipal)
                  const PopupMenuItem(
                    value: _Accion.principal,
                    child: Text('Hacer principal'),
                  ),
                const PopupMenuItem(
                  value: _Accion.eliminar,
                  child: Text('Eliminar'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _ejecutar(
    BuildContext context,
    WidgetRef ref,
    _Accion accion,
  ) async {
    final api = ref.read(checkoutApiProvider);
    try {
      switch (accion) {
        case _Accion.editar:
          final datos = await pedirDireccion(context, editar: direccion);
          if (datos == null) return;
          await api.actualizarDireccion(direccion.id, datos: datos);
        case _Accion.principal:
          await api.actualizarDireccion(direccion.id, principal: true);
        case _Accion.eliminar:
          final acepto = await confirmar(
            context,
            titulo: '¿Eliminar esta dirección?',
            mensaje: direccion.resumen,
            accion: 'Eliminar',
          );
          if (!acepto) return;
          await api.eliminarDireccion(direccion.id);
      }
      ref.invalidate(direccionesProvider);
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
    }
  }
}
