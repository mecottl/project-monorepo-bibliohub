import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/checkout.dart';

/// Confirmación de la compra con el número de orden. No se puede volver al pago.
class PedidoConfirmadoPage extends ConsumerWidget {
  const PedidoConfirmadoPage({super.key, this.pedidoId});

  final String? pedidoId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final haySesion = ref.watch(sesionProvider);
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final orden = pedidoId == null ? null : numeroDeOrden(pedidoId!);

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (_, _) => context.go('/'),
      child: Scaffold(
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 72,
                        height: 72,
                        decoration: BoxDecoration(
                          color: c.exitoFondo,
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          Icons.check,
                          size: 40,
                          color: c.exitoTexto,
                          semanticLabel: 'Compra confirmada',
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    Semantics(
                      header: true,
                      child: Text(
                        '¡Gracias por tu compra!',
                        textAlign: TextAlign.center,
                        style: tema.headlineMedium,
                      ),
                    ),
                    if (orden != null) ...[
                      const SizedBox(height: 16),
                      Text(
                        'Tu número de orden',
                        textAlign: TextAlign.center,
                        style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                      ),
                      const SizedBox(height: 4),
                      Semantics(
                        label: 'Número de orden $orden',
                        excludeSemantics: true,
                        child: SelectableText(
                          '#$orden',
                          textAlign: TextAlign.center,
                          style: tema.headlineSmall?.copyWith(
                            fontFamily: tema.bodyLarge?.fontFamily,
                            color: c.acentoTexto,
                            letterSpacing: 1.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                    if (!haySesion) ...[
                      const SizedBox(height: 16),
                      Text(
                        'Crea tu cuenta con el mismo teléfono para ver tu pedido '
                        'y los puntos que acumulaste.',
                        textAlign: TextAlign.center,
                        style: tema.bodyMedium,
                      ),
                    ],
                    const SizedBox(height: 32),
                    if (!haySesion) ...[
                      FilledButton(
                        onPressed: () => context.push('/registro'),
                        child: const Text('Crear mi cuenta'),
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (haySesion && pedidoId != null) ...[
                      FilledButton(
                        onPressed: () =>
                            context.go('/cuenta/pedidos/online/$pedidoId'),
                        child: const Text('Ver mi pedido'),
                      ),
                      const SizedBox(height: 12),
                    ],
                    OutlinedButton(
                      onPressed: () => context.go('/'),
                      child: const Text('Seguir comprando'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
