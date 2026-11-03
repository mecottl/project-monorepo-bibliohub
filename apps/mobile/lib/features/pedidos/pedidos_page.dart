import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format/fecha.dart';
import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/pedido.dart';
import '../../domain/pedidos/pedidos_service.dart';
import '../../widgets/chip_estado.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/portada_libro.dart';

/// Historial del cliente: pedidos en línea y compras en la tienda, del más reciente al
/// más antiguo. Se actualiza con pull-to-refresh.
class PedidosPage extends ConsumerWidget {
  const PedidosPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final historial = ref.watch(historialProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Mis pedidos')),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(historialProvider);
          await ref
              .read(historialProvider.future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: historial.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ErrorReintento(
                mensaje: ApiException.desde(e).message,
                alReintentar: () => ref.invalidate(historialProvider),
              ),
            ],
          ),
          data: (pedidos) => pedidos.isEmpty
              ? const _Vacio()
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                  itemCount: pedidos.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, i) => _TarjetaPedido(pedido: pedidos[i]),
                ),
        ),
      ),
    );
  }
}

class _TarjetaPedido extends StatelessWidget {
  const _TarjetaPedido({required this.pedido});

  final Pedido pedido;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final pasos = pasosRastreo(pedido.tipoEntrega);
    final paso = pasos.indexOf(pedido.estado);
    final primeras = pedido.lineas.take(3).toList();
    final resto = pedido.lineas.length - primeras.length;
    final titulo = pedido.esTienda
        ? 'Compra en tienda #${pedido.numeroOrden}'
        : 'Pedido #${pedido.numeroOrden}';

    return Semantics(
      button: true,
      label:
          '$titulo, ${pedido.etiquetaEstado}, ${formatoFecha(pedido.fecha)}, '
          '${pedido.unidades} ${pedido.unidades == 1 ? 'libro' : 'libros'}, '
          '${formatoMoneda(pedido.totales.total)}',
      excludeSemantics: true,
      child: Material(
        color: c.superficie,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(color: c.beige),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: () => context.push(
            '/cuenta/pedidos/${pedido.origen.name}/${pedido.id}',
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        titulo,
                        style: tema.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    ChipEstado(pedido: pedido),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  formatoFecha(pedido.fecha),
                  style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    for (final l in primeras)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: SizedBox(
                          width: 44,
                          child: PortadaLibro(
                            titulo: l.titulo,
                            imagenUrl: l.imagenUrl,
                            radio: 4,
                          ),
                        ),
                      ),
                    if (resto > 0)
                      Text(
                        '+$resto',
                        style: tema.titleSmall?.copyWith(color: c.grisOscuro),
                      ),
                  ],
                ),
                if (pedido.activo && paso >= 0) ...[
                  const SizedBox(height: 12),
                  LinearProgressIndicator(
                    value: (paso + 1) / pasos.length,
                    minHeight: 6,
                    borderRadius: BorderRadius.circular(3),
                    backgroundColor: c.beige,
                    color: c.cafeMedio,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Paso ${paso + 1} de ${pasos.length}: ${pedido.estado.texto}',
                    style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                  ),
                ],
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '${pedido.unidades} ${pedido.unidades == 1 ? 'libro' : 'libros'}',
                      style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                    ),
                    Text(
                      formatoMoneda(pedido.totales.total),
                      style: tema.titleSmall?.copyWith(
                        color: c.acentoTexto,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Vacio extends StatelessWidget {
  const _Vacio();

  @override
  Widget build(BuildContext context) => ListView(
    // Permite el pull-to-refresh también sin pedidos.
    physics: const AlwaysScrollableScrollPhysics(),
    children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(32, 96, 32, 32),
        child: Column(
          children: [
            Icon(
              Icons.receipt_long_outlined,
              size: 56,
              color: context.colores.grisClaro,
            ),
            const SizedBox(height: 12),
            Text(
              'Aún no tienes pedidos',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 4),
            Text(
              'Cuando compres, aquí verás su estado.',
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
