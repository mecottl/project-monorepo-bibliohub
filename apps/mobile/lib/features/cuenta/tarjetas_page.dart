import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/cuenta/cuenta_service.dart';
import '../../domain/pedidos/checkout.dart';
import '../../domain/pedidos/checkout_service.dart';
import '../../domain/pedidos/pasarela_pago.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/error_reintento.dart';

/// Tarjetas guardadas: elegir la predeterminada, eliminar y agregar una nueva
/// (Stripe la guarda sin cobrar nada).
class TarjetasPage extends ConsumerStatefulWidget {
  const TarjetasPage({super.key});

  @override
  ConsumerState<TarjetasPage> createState() => _TarjetasPageState();
}

class _TarjetasPageState extends ConsumerState<TarjetasPage> {
  bool _agregando = false;

  Future<void> _agregar() async {
    setState(() => _agregando = true);
    try {
      final secreto = await ref
          .read(cuentaApiProvider)
          .iniciarGuardadoTarjeta();
      final resultado = await ref
          .read(pasarelaPagoProvider)
          .guardarTarjeta(secreto);
      if (!mounted) return;
      switch (resultado) {
        case PagoExitoso():
          ref.invalidate(tarjetasProvider);
          avisar(context, 'Tarjeta guardada');
        case PagoCancelado():
          break;
        case PagoFallido(:final mensaje):
          avisar(context, mensaje);
      }
    } catch (e) {
      if (mounted) avisar(context, ApiException.desde(e).message);
    } finally {
      if (mounted) setState(() => _agregando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tarjetas = ref.watch(tarjetasProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Tarjetas guardadas')),
      body: tarjetas.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ErrorReintento(
              mensaje: ApiException.desde(e).message,
              alReintentar: () => ref.invalidate(tarjetasProvider),
            ),
          ],
        ),
        data: (lista) => RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(tarjetasProvider);
            await ref
                .read(tarjetasProvider.future)
                .then<void>((_) {}, onError: (_) {});
          },
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
            children: [
              if (lista.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 24),
                  child: Text(
                    'Aún no tienes tarjetas guardadas.',
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: context.colores.grisOscuro,
                    ),
                  ),
                ),
              for (final t in lista) ...[
                _Tarjeta(tarjeta: t),
                const SizedBox(height: 12),
              ],
              OutlinedButton.icon(
                onPressed: _agregando ? null : _agregar,
                icon: _agregando
                    ? const SizedBox(
                        height: 18,
                        width: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.add_card),
                label: const Text('Agregar una tarjeta'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

enum _Accion { predeterminada, eliminar }

class _Tarjeta extends ConsumerWidget {
  const _Tarjeta({required this.tarjeta});

  final TarjetaGuardada tarjeta;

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
          children: [
            Icon(Icons.credit_card, color: c.acentoTexto),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    tarjeta.etiqueta,
                    style: tema.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    'Vence ${tarjeta.vence}',
                    style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                  ),
                  if (tarjeta.predeterminada)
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
                        child: Text('Predeterminada', style: tema.labelSmall),
                      ),
                    ),
                ],
              ),
            ),
            PopupMenuButton<_Accion>(
              tooltip: 'Opciones de ${tarjeta.etiqueta}',
              onSelected: (a) => _ejecutar(context, ref, a),
              itemBuilder: (_) => [
                if (!tarjeta.predeterminada)
                  const PopupMenuItem(
                    value: _Accion.predeterminada,
                    child: Text('Hacer predeterminada'),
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
    final api = ref.read(cuentaApiProvider);
    try {
      switch (accion) {
        case _Accion.predeterminada:
          await api.establecerTarjetaPredeterminada(tarjeta.id);
        case _Accion.eliminar:
          final acepto = await confirmar(
            context,
            titulo: '¿Eliminar esta tarjeta?',
            mensaje: tarjeta.etiqueta,
            accion: 'Eliminar',
          );
          if (!acepto) return;
          await api.eliminarTarjeta(tarjeta.id);
      }
      ref.invalidate(tarjetasProvider);
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
    }
  }
}
