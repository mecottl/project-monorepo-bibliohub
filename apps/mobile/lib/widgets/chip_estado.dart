import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../domain/pedidos/pedido.dart';

/// Estado de un pedido: amarillo en curso, verde entregado, rojo cancelado.
class ChipEstado extends StatelessWidget {
  const ChipEstado({super.key, required this.pedido});

  final Pedido pedido;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final (fondo, texto) = switch (pedido.estado) {
      EstadoPedido.entregado => (c.exitoFondo, c.exitoTexto),
      EstadoPedido.cancelado => (c.errorFondo, c.errorTexto),
      _ => (c.avisoFondo, c.avisoTexto),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: fondo,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        pedido.etiquetaEstado,
        style: Theme.of(context).textTheme.labelMedium?.copyWith(
          color: texto,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
