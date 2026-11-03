import 'package:flutter/material.dart';

import '../core/format/moneda.dart';
import '../core/theme/app_colors.dart';
import '../domain/catalogo/libro.dart';
import 'corazon_deseo.dart';
import 'portada_libro.dart';

/// Alto de una [LibroCard] de [ancho] dado: portada 2:3 más el bloque de texto
/// (título de 2 líneas, autor y precio), que crece con el tamaño de texto del sistema.
double alturaLibroCard(BuildContext context, double ancho) =>
    ancho * 1.5 + MediaQuery.textScalerOf(context).scale(100);

/// Tarjeta de libro para cuadrículas y carruseles. Toda la tarjeta es un solo
/// control táctil con una etiqueta semántica completa.
class LibroCard extends StatelessWidget {
  const LibroCard({super.key, required this.libro, required this.alPulsar});

  final Libro libro;
  final VoidCallback alPulsar;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final autor = libro.autoresTexto;
    final tarjeta = Semantics(
      button: true,
      label:
          '${libro.titulo}${autor == null ? '' : ', de $autor'}, '
          '${formatoMoneda(libro.precioVenta)}'
          '${libro.disponible ? '' : ', agotado'}',
      excludeSemantics: true,
      child: InkWell(
        onTap: alPulsar,
        borderRadius: BorderRadius.circular(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                PortadaLibro(titulo: libro.titulo, imagenUrl: libro.imagenUrl),
                if (!libro.disponible)
                  Positioned(
                    top: 8,
                    left: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: c.errorFondo,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        'Agotado',
                        style: tema.labelSmall?.copyWith(
                          color: c.errorTexto,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              libro.titulo,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: tema.titleSmall?.copyWith(fontWeight: FontWeight.w600),
            ),
            if (autor != null)
              Text(
                autor,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: tema.bodySmall?.copyWith(color: c.grisOscuro),
              ),
            const SizedBox(height: 2),
            Text(
              formatoMoneda(libro.precioVenta),
              style: tema.titleSmall?.copyWith(
                color: c.acentoTexto,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
    // El corazón va fuera del InkWell para ser un control aparte (no abre la ficha).
    return Stack(
      children: [
        tarjeta,
        Positioned(
          top: 0,
          right: 0,
          child: CorazonDeseo(libro: libro, sobreImagen: true),
        ),
      ],
    );
  }
}
