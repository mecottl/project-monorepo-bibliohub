import 'package:flutter/material.dart';

import '../core/format/moneda.dart';
import '../core/theme/app_colors.dart';
import '../domain/pedidos/checkout.dart';

/// Subtotal, descuento por puntos, envío y total del pedido.
class ResumenTotales extends StatelessWidget {
  const ResumenTotales({
    super.key,
    required this.totales,
    this.yaHecho = false,
  });

  final TotalesCheckout totales;

  /// Para un pedido ya realizado: los puntos "ganaste" en lugar de "ganas".
  final bool yaHecho;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    Widget fila(String texto, String valor, {bool fuerte = false}) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Text(
              texto,
              style: fuerte ? tema.titleMedium : tema.bodyMedium,
            ),
          ),
          const SizedBox(width: 12),
          Text(
            valor,
            style: (fuerte ? tema.titleMedium : tema.bodyMedium)?.copyWith(
              fontWeight: fuerte ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ],
      ),
    );

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: c.superficie,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: c.beige),
      ),
      child: Column(
        children: [
          fila('Subtotal', formatoMoneda(totales.subtotal)),
          if (totales.descuentoPuntos > 0)
            fila(
              'Descuento por puntos',
              '− ${formatoMoneda(totales.descuentoPuntos)}',
            ),
          fila(
            'Envío',
            totales.costoEnvio > 0
                ? formatoMoneda(totales.costoEnvio)
                : 'Gratis',
          ),
          const Divider(height: 20),
          fila('Total', formatoMoneda(totales.total), fuerte: true),
          if (totales.puntosGanados > 0)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  yaHecho
                      ? 'Con esta compra ganaste ${totales.puntosGanados} puntos'
                      : 'Con esta compra ganas ${totales.puntosGanados} puntos',
                  style: tema.bodySmall?.copyWith(color: c.exitoTexto),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
