import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/carrito/carrito_provider.dart';
import '../../domain/catalogo/libro.dart';
import '../../domain/deseos/deseos_service.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/portada_libro.dart';

/// Libros que el cliente guardó. Cada uno se puede mover al carrito o quitar de la lista.
class ListaDeseosPage extends ConsumerWidget {
  const ListaDeseosPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lista = ref.watch(deseosListaProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Lista de deseos')),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(deseosListaProvider);
          ref.invalidate(deseosProvider);
          await ref
              .read(deseosListaProvider.future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: lista.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ErrorReintento(
                mensaje: ApiException.desde(e).message,
                alReintentar: () => ref.invalidate(deseosListaProvider),
              ),
            ],
          ),
          data: (libros) => libros.isEmpty
              ? const _Vacia()
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                  itemCount: libros.length,
                  separatorBuilder: (_, _) => const Divider(height: 24),
                  itemBuilder: (_, i) => _Fila(libro: libros[i]),
                ),
        ),
      ),
    );
  }
}

class _Fila extends ConsumerWidget {
  const _Fila({required this.libro});

  final Libro libro;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final autor = libro.autoresTexto;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InkWell(
          onTap: () => context.push('/libro/${libro.id}'),
          child: SizedBox(
            width: 72,
            child: PortadaLibro(
              titulo: libro.titulo,
              imagenUrl: libro.imagenUrl,
              radio: 6,
            ),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                onTap: () => context.push('/libro/${libro.id}'),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      libro.titulo,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: tema.titleSmall?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (autor != null)
                      Text(
                        autor,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                      ),
                    const SizedBox(height: 4),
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
              const SizedBox(height: 8),
              FilledButton.tonal(
                onPressed: libro.disponible
                    ? () => _moverAlCarrito(context, ref)
                    : null,
                style: FilledButton.styleFrom(
                  minimumSize: const Size(0, 44),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                ),
                child: Text(libro.disponible ? 'Mover al carrito' : 'Agotado'),
              ),
            ],
          ),
        ),
        IconButton(
          tooltip: 'Quitar ${libro.titulo} de la lista',
          icon: const Icon(Icons.delete_outline),
          onPressed: () => _quitar(context, ref),
        ),
      ],
    );
  }

  Future<void> _quitar(BuildContext context, WidgetRef ref) async {
    try {
      await ref.read(deseosProvider.notifier).fijar(libro.id, false);
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
    }
  }

  /// Agrega el libro al carrito y, si se pudo, lo quita de la lista.
  Future<void> _moverAlCarrito(BuildContext context, WidgetRef ref) async {
    try {
      await ref.read(carritoProvider.notifier).agregar(libro);
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
      return;
    }
    try {
      await ref.read(deseosProvider.notifier).fijar(libro.id, false);
      if (context.mounted) avisar(context, 'Movido al carrito');
    } catch (e) {
      if (context.mounted) {
        avisar(
          context,
          'Se agregó al carrito, pero no se pudo quitar de la lista: '
          '${ApiException.desde(e).message}',
        );
      }
    }
  }
}

class _Vacia extends StatelessWidget {
  const _Vacia();

  @override
  Widget build(BuildContext context) => ListView(
    physics: const AlwaysScrollableScrollPhysics(),
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(32, 96, 32, 32),
        child: Column(
          children: [
            Icon(
              Icons.favorite_border,
              size: 56,
              color: context.colores.grisClaro,
            ),
            const SizedBox(height: 12),
            Text(
              'Tu lista está vacía',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 4),
            Text(
              'Toca el corazón de un libro para guardarlo aquí.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: context.colores.grisOscuro,
              ),
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () => context.go('/catalogo'),
              child: const Text('Explorar el catálogo'),
            ),
          ],
        ),
      ),
    ],
  );
}
