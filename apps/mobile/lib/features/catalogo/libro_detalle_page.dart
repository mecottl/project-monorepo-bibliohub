import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../domain/carrito/carrito_provider.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/catalogo/catalogo_service.dart';
import '../../domain/catalogo/libro.dart';
import '../../widgets/corazon_deseo.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/libro_card.dart';
import '../../widgets/portada_libro.dart';

/// Ficha de un libro: portada, datos, sinopsis y sugeridos de su categoría.
class LibroDetallePage extends ConsumerWidget {
  const LibroDetallePage({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final libro = ref.watch(libroProvider(id));
    return Scaffold(
      appBar: AppBar(
        actions: [if (libro.hasValue) CorazonDeseo(libro: libro.requireValue)],
      ),
      body: libro.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) {
          final e = ApiException.desde(error);
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (e.statusCode == 404 || e.statusCode == 400)
                _NoEncontrado(alVolver: () => context.go('/'))
              else
                ErrorReintento(
                  mensaje: e.message,
                  alReintentar: () => ref.invalidate(libroProvider(id)),
                ),
            ],
          );
        },
        data: (libro) => _Ficha(libro: libro),
      ),
    );
  }
}

class _Ficha extends ConsumerWidget {
  const _Ficha({required this.libro});

  final Libro libro;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final sugeridos = ref.watch(sugeridosProvider(libro));
    final autores = libro.autoresTexto;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 240),
            child: Semantics(
              label: 'Portada de ${libro.titulo}',
              image: true,
              child: PortadaLibro(
                titulo: libro.titulo,
                imagenUrl: libro.imagenUrl,
                radio: 14,
              ),
            ),
          ),
        ),
        const SizedBox(height: 20),
        Semantics(
          header: true,
          child: Text(libro.titulo, style: tema.headlineMedium),
        ),
        if (autores != null) ...[
          const SizedBox(height: 4),
          Text(autores, style: tema.titleMedium?.copyWith(color: c.grisOscuro)),
        ],
        const SizedBox(height: 12),
        Row(
          children: [
            _Insignia(
              texto: libro.disponible ? 'Disponible' : 'Agotado',
              fondo: libro.disponible ? c.exitoFondo : c.errorFondo,
              color: libro.disponible ? c.exitoTexto : c.errorTexto,
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          formatoMoneda(libro.precioVenta),
          style: tema.headlineSmall?.copyWith(
            fontFamily: tema.bodyLarge?.fontFamily,
            color: c.acentoTexto,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 16),
        _AgregarAlCarrito(libro: libro),
        const SizedBox(height: 20),
        if (libro.editorial != null)
          _Dato(etiqueta: 'Editorial', valor: libro.editorial!),
        if (libro.categoria != null)
          _Dato(etiqueta: 'Categoría', valor: libro.categoria!.nombre),
        _Dato(etiqueta: 'ISBN', valor: libro.isbn),
        if (libro.sinopsis != null && libro.sinopsis!.trim().isNotEmpty) ...[
          const SizedBox(height: 20),
          Semantics(
            header: true,
            child: Text('Sinopsis', style: tema.titleLarge),
          ),
          const SizedBox(height: 8),
          Text(libro.sinopsis!, style: tema.bodyLarge),
        ],
        sugeridos.maybeWhen(
          data: (lista) => lista.isEmpty
              ? const SizedBox.shrink()
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(height: 32),
                    Semantics(
                      header: true,
                      child: Text(
                        'También te puede gustar',
                        style: tema.titleLarge,
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      height: alturaLibroCard(context, 140),
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: lista.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 14),
                        itemBuilder: (_, i) => SizedBox(
                          width: 140,
                          child: LibroCard(
                            libro: lista[i],
                            alPulsar: () => context.pushReplacement(
                              '/libro/${lista[i].id}',
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
          orElse: () => const SizedBox.shrink(),
        ),
      ],
    );
  }
}

/// Agrega una unidad al carrito sin exigir sesión; avisa si ya no hay más stock.
class _AgregarAlCarrito extends ConsumerWidget {
  const _AgregarAlCarrito({required this.libro});

  final Libro libro;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return FilledButton.icon(
      onPressed: libro.disponible ? () => _agregar(context, ref) : null,
      icon: const Icon(Icons.add_shopping_cart),
      label: Text(libro.disponible ? 'Agregar al carrito' : 'Agotado'),
    );
  }

  Future<void> _agregar(BuildContext context, WidgetRef ref) async {
    final mensajero = ScaffoldMessenger.of(context);
    final router = GoRouter.maybeOf(context);
    try {
      await ref.read(carritoProvider.notifier).agregar(libro);
      mensajero
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: const Text('Agregado al carrito'),
            action: SnackBarAction(
              label: 'Ver carrito',
              onPressed: () => router?.go('/carrito'),
            ),
          ),
        );
    } catch (e) {
      mensajero
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(ApiException.desde(e).message)));
    }
  }
}

class _Dato extends StatelessWidget {
  const _Dato({required this.etiqueta, required this.valor});

  final String etiqueta;
  final String valor;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 96,
            child: Text(
              etiqueta,
              style: tema.bodyMedium?.copyWith(
                color: context.colores.grisOscuro,
              ),
            ),
          ),
          Expanded(child: Text(valor, style: tema.bodyLarge)),
        ],
      ),
    );
  }
}

class _Insignia extends StatelessWidget {
  const _Insignia({
    required this.texto,
    required this.fondo,
    required this.color,
  });

  final String texto;
  final Color fondo;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
    decoration: BoxDecoration(
      color: fondo,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      texto,
      style: Theme.of(context).textTheme.labelLarge?.copyWith(
        color: color,
        fontWeight: FontWeight.w600,
      ),
    ),
  );
}

class _NoEncontrado extends StatelessWidget {
  const _NoEncontrado({required this.alVolver});

  final VoidCallback alVolver;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 48),
    child: Column(
      children: [
        Text(
          'No encontramos este libro.',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const SizedBox(height: 16),
        OutlinedButton(
          onPressed: alVolver,
          child: const Text('Volver al inicio'),
        ),
      ],
    ),
  );
}
