import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/pedido.dart';

/// Línea de tiempo vertical del pedido: recibido → en preparación → listo → (enviado →)
/// entregado. Los pasos anteriores al actual salen completados.
class LineaTiempo extends StatelessWidget {
  const LineaTiempo({super.key, required this.pedido});

  final Pedido pedido;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final pasos = pasosRastreo(pedido.tipoEntrega);
    final actual = pasos.indexOf(pedido.estado);
    // Un pedido entregado ya completó todos sus pasos.
    final terminado = pedido.estado == EstadoPedido.entregado;

    return Column(
      children: [
        for (var i = 0; i < pasos.length; i++)
          _Paso(
            numero: i + 1,
            texto: pasos[i].texto,
            estado: terminado || i < actual
                ? _EstadoPaso.completado
                : i == actual
                ? _EstadoPaso.enCurso
                : _EstadoPaso.pendiente,
            ultimo: i == pasos.length - 1,
            color: c.cafeMedio,
            tema: tema,
          ),
      ],
    );
  }
}

enum _EstadoPaso {
  completado('Completado'),
  enCurso('En curso'),
  pendiente('Pendiente');

  const _EstadoPaso(this.texto);

  final String texto;
}

class _Paso extends StatelessWidget {
  const _Paso({
    required this.numero,
    required this.texto,
    required this.estado,
    required this.ultimo,
    required this.color,
    required this.tema,
  });

  final int numero;
  final String texto;
  final _EstadoPaso estado;
  final bool ultimo;
  final Color color;
  final TextTheme tema;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final hecho = estado == _EstadoPaso.completado;
    final activo = estado == _EstadoPaso.enCurso;
    return Semantics(
      label: 'Paso $numero, $texto, ${estado.texto}',
      excludeSemantics: true,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              width: 32,
              child: Column(
                children: [
                  Container(
                    width: 28,
                    height: 28,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: hecho || activo ? color : c.superficie,
                      border: Border.all(
                        color: hecho || activo ? color : c.beige,
                        width: 2,
                      ),
                    ),
                    child: hecho
                        ? Icon(Icons.check, size: 16, color: c.superficie)
                        : Text(
                            '$numero',
                            style: tema.labelMedium?.copyWith(
                              color: activo ? c.superficie : c.grisOscuro,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                  ),
                  if (!ultimo)
                    Expanded(
                      child: Container(
                        width: 2,
                        color: hecho ? color : c.beige,
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(bottom: ultimo ? 0 : 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      texto,
                      style: tema.titleSmall?.copyWith(
                        fontWeight: activo ? FontWeight.w700 : FontWeight.w500,
                        color: estado == _EstadoPaso.pendiente
                            ? c.grisClaro
                            : c.negroSuave,
                      ),
                    ),
                    Text(
                      estado.texto,
                      style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
