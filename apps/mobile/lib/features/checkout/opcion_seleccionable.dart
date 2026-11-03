import 'package:flutter/material.dart';

import '../../core/format/moneda.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/checkout.dart';

/// Tarjeta de una opción excluyente (dirección, tarjeta…). Toda la tarjeta es el
/// control y anuncia si está seleccionada.
class OpcionSeleccionable extends StatelessWidget {
  const OpcionSeleccionable({
    super.key,
    required this.seleccionada,
    required this.titulo,
    required this.alPulsar,
    this.subtitulo,
    this.etiqueta,
    this.icono,
  });

  final bool seleccionada;
  final String titulo;
  final String? subtitulo;
  final String? etiqueta;
  final IconData? icono;
  final VoidCallback alPulsar;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return Semantics(
      button: true,
      selected: seleccionada,
      inMutuallyExclusiveGroup: true,
      child: Material(
        color: c.superficie,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: seleccionada ? c.cafeMedio : c.beige,
            width: seleccionada ? 2 : 1,
          ),
        ),
        child: InkWell(
          onTap: alPulsar,
          borderRadius: BorderRadius.circular(12),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 56),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                children: [
                  if (icono != null) ...[
                    Icon(icono, color: c.acentoTexto),
                    const SizedBox(width: 12),
                  ],
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          titulo,
                          style: tema.titleSmall?.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (subtitulo != null)
                          Text(
                            subtitulo!,
                            style: tema.bodySmall?.copyWith(
                              color: c.grisOscuro,
                            ),
                          ),
                        if (etiqueta != null)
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
                              child: Text(etiqueta!, style: tema.labelSmall),
                            ),
                          ),
                      ],
                    ),
                  ),
                  Icon(
                    seleccionada
                        ? Icons.radio_button_checked
                        : Icons.radio_button_unchecked,
                    color: seleccionada ? c.cafeMedio : c.grisClaro,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Subtotal, descuento por puntos, envío y total del pedido.
class ResumenTotales extends StatelessWidget {
  const ResumenTotales({super.key, required this.totales});

  final TotalesCheckout totales;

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
                  'Con esta compra ganas ${totales.puntosGanados} puntos',
                  style: tema.bodySmall?.copyWith(color: c.exitoTexto),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
