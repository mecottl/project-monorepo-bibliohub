import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/carrito/carrito.dart';
import '../../domain/carrito/carrito_provider.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/portada_libro.dart';

/// Carrito del visitante (en el teléfono) o del cliente (en el servidor).
class CarritoPage extends ConsumerWidget {
  const CarritoPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final carrito = ref.watch(carritoProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Carrito'),
        actions: [
          if (carrito.value?.estaVacio == false)
            TextButton(
              onPressed: () => _confirmarVaciar(context, ref),
              child: const Text('Vaciar'),
            ),
        ],
      ),
      body: carrito.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ErrorReintento(
              mensaje: ApiException.desde(error).message,
              alReintentar: () => ref.invalidate(carritoProvider),
            ),
          ],
        ),
        data: (carrito) => carrito.estaVacio
            ? const _Vacio()
            : Column(
                children: [
                  Expanded(
                    child: ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                      itemCount: carrito.items.length,
                      separatorBuilder: (_, _) => const Divider(height: 24),
                      itemBuilder: (_, i) => _Linea(item: carrito.items[i]),
                    ),
                  ),
                  _Resumen(carrito: carrito),
                ],
              ),
      ),
    );
  }

  Future<void> _confirmarVaciar(BuildContext context, WidgetRef ref) async {
    final confirmado = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('¿Vaciar el carrito?'),
        content: const Text('Se quitarán todos los libros.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Vaciar'),
          ),
        ],
      ),
    );
    if (confirmado != true || !context.mounted) return;
    await _intentar(context, () => ref.read(carritoProvider.notifier).vaciar());
  }
}

/// Ejecuta una operación del carrito y muestra el error (p. ej. sin stock) si falla.
Future<void> _intentar(
  BuildContext context,
  Future<void> Function() operacion,
) async {
  final mensajero = ScaffoldMessenger.of(context);
  try {
    await operacion();
  } catch (e) {
    mensajero
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(ApiException.desde(e).message)));
  }
}

class _Linea extends ConsumerWidget {
  const _Linea({required this.item});

  final ItemCarrito item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final carrito = ref.read(carritoProvider.notifier);

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        InkWell(
          onTap: () => context.push('/libro/${item.libroId}'),
          child: SizedBox(
            width: 64,
            child: PortadaLibro(
              titulo: item.titulo,
              imagenUrl: item.imagenUrl,
              radio: 6,
            ),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.titulo,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: tema.titleSmall?.copyWith(fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 2),
              Text(
                formatoMoneda(item.precioVenta),
                style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  _Cantidad(
                    cantidad: item.cantidad,
                    titulo: item.titulo,
                    puedeSumar: !item.enElTope,
                    alCambiar: (n) => _intentar(
                      context,
                      () => carrito.cambiarCantidad(item.libroId, n),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    formatoMoneda(item.subtotal),
                    style: tema.titleSmall?.copyWith(
                      color: c.acentoTexto,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              if (item.enElTope)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    item.stockActual == 1
                        ? 'Solo queda 1 unidad'
                        : 'Solo quedan ${item.stockActual} unidades',
                    style: tema.bodySmall?.copyWith(color: c.avisoTexto),
                  ),
                ),
            ],
          ),
        ),
        IconButton(
          tooltip: 'Quitar ${item.titulo}',
          icon: const Icon(Icons.delete_outline),
          onPressed: () =>
              _intentar(context, () => carrito.quitar(item.libroId)),
        ),
      ],
    );
  }
}

/// Selector − cantidad + con objetivos táctiles de 48 dp.
class _Cantidad extends StatelessWidget {
  const _Cantidad({
    required this.cantidad,
    required this.titulo,
    required this.puedeSumar,
    required this.alCambiar,
  });

  final int cantidad;
  final String titulo;
  final bool puedeSumar;
  final ValueChanged<int> alCambiar;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton.outlined(
          tooltip: 'Quitar una unidad de $titulo',
          icon: const Icon(Icons.remove),
          onPressed: () => alCambiar(cantidad - 1),
        ),
        Semantics(
          label: '$cantidad unidades',
          excludeSemantics: true,
          child: SizedBox(
            width: 36,
            child: Text(
              '$cantidad',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
        ),
        IconButton.outlined(
          tooltip: 'Agregar una unidad de $titulo',
          icon: const Icon(Icons.add),
          onPressed: puedeSumar ? () => alCambiar(cantidad + 1) : null,
        ),
      ],
    );
  }
}

class _Resumen extends StatelessWidget {
  const _Resumen({required this.carrito});

  final Carrito carrito;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final unidades = carrito.totalItems;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(
        color: c.superficie,
        border: Border(top: BorderSide(color: c.beige)),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  unidades == 1
                      ? 'Subtotal (1 libro)'
                      : 'Subtotal ($unidades libros)',
                  style: tema.bodyLarge,
                ),
                Text(
                  formatoMoneda(carrito.subtotal),
                  style: tema.titleLarge?.copyWith(
                    fontFamily: tema.bodyLarge?.fontFamily,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: () => context.push('/checkout'),
              child: const Text('Continuar con la compra'),
            ),
          ],
        ),
      ),
    );
  }
}

class _Vacio extends StatelessWidget {
  const _Vacio();

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.shopping_cart_outlined,
              size: 56,
              color: context.colores.grisClaro,
            ),
            const SizedBox(height: 12),
            Text('Tu carrito está vacío', style: tema.titleLarge),
            const SizedBox(height: 4),
            Text(
              'Agrega libros desde el catálogo.',
              style: tema.bodyMedium?.copyWith(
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
    );
  }
}
