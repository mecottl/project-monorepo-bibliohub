import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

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
