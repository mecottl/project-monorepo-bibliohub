import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';

/// Mensaje de error del formulario (mismo estilo que el resto de la app).
class MensajeError extends StatelessWidget {
  const MensajeError(this.texto, {super.key});

  final String texto;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: c.errorFondo,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Semantics(
        liveRegion: true,
        child: Text(texto, style: TextStyle(color: c.errorTexto)),
      ),
    );
  }
}
