import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';

/// Portada 2:3 con caché de disco; sin imagen (o si falla) muestra el título.
class PortadaLibro extends StatelessWidget {
  const PortadaLibro({
    super.key,
    required this.titulo,
    this.imagenUrl,
    this.radio = 10,
  });

  final String titulo;
  final String? imagenUrl;
  final double radio;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final sinImagen = Container(
      color: c.beige,
      padding: const EdgeInsets.all(12),
      alignment: Alignment.center,
      child: Text(
        titulo,
        textAlign: TextAlign.center,
        maxLines: 5,
        overflow: TextOverflow.ellipsis,
        style: Theme.of(
          context,
        ).textTheme.titleMedium?.copyWith(color: c.acentoTexto),
      ),
    );
    final url = imagenUrl;
    return AspectRatio(
      aspectRatio: 2 / 3,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radio),
        child: url == null
            ? sinImagen
            : CachedNetworkImage(
                imageUrl: url,
                fit: BoxFit.cover,
                fadeInDuration: const Duration(milliseconds: 150),
                placeholder: (_, _) => ColoredBox(color: c.beige),
                errorWidget: (_, _, _) => sinImagen,
              ),
      ),
    );
  }
}
