import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

import '../../core/format/fecha.dart';
import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/pedidos/comprobante.dart';
import '../../domain/pedidos/pedido.dart';
import '../../domain/pedidos/pedidos_service.dart';
import '../../widgets/chip_estado.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/portada_libro.dart';
import '../../widgets/resumen_totales.dart';
import 'linea_tiempo.dart';

/// Detalle de un pedido o compra en tienda: estado y línea de tiempo, libros, totales,
/// entrega y pago.
class PedidoDetallePage extends ConsumerWidget {
  const PedidoDetallePage({super.key, required this.origen, required this.id});

  final OrigenPedido origen;
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pedido = ref.watch(pedidoProvider((origen, id)));
    return Scaffold(
      appBar: AppBar(
        actions: [
          if (pedido.hasValue)
            IconButton(
              icon: const Icon(Icons.ios_share),
              tooltip: 'Compartir comprobante',
              onPressed: () => SharePlus.instance.share(
                ShareParams(
                  text: comprobanteTexto(pedido.requireValue),
                  subject:
                      'Comprobante BiblioHub #${pedido.requireValue.numeroOrden}',
                ),
              ),
            ),
        ],
        title: Text(
          pedido.hasValue
              ? (pedido.requireValue.esTienda
                    ? 'Compra #${pedido.requireValue.numeroOrden}'
                    : 'Pedido #${pedido.requireValue.numeroOrden}')
              : 'Pedido',
          // Inter y no Playfair: el número de orden lleva cifras que se leen mejor sin estilo antiguo.
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
            fontFamily: Theme.of(context).textTheme.bodyLarge?.fontFamily,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(pedidoProvider((origen, id)));
          await ref
              .read(pedidoProvider((origen, id)).future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: pedido.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) {
            final error = ApiException.desde(e);
            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (error.statusCode == 404)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 48),
                    child: Center(child: Text('No encontramos este pedido.')),
                  )
                else
                  ErrorReintento(
                    mensaje: error.message,
                    alReintentar: () =>
                        ref.invalidate(pedidoProvider((origen, id))),
                  ),
              ],
            );
          },
          data: (p) => _Contenido(pedido: p),
        ),
      ),
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({required this.pedido});

  final Pedido pedido;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Row(
          children: [
            ChipEstado(pedido: pedido),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                formatoFechaHora(pedido.fecha),
                textAlign: TextAlign.end,
                style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),
        if (pedido.estado == EstadoPedido.cancelado)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.errorFondo,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              pedido.esTienda
                  ? 'Esta compra fue cancelada.'
                  : 'Este pedido fue cancelado.',
              style: TextStyle(color: c.errorTexto),
            ),
          )
        else if (!pedido.esTienda) ...[
          Semantics(
            header: true,
            child: Text('Seguimiento', style: tema.titleLarge),
          ),
          const SizedBox(height: 12),
          LineaTiempo(pedido: pedido),
        ],
        const SizedBox(height: 24),
        Semantics(header: true, child: Text('Libros', style: tema.titleLarge)),
        const SizedBox(height: 8),
        for (final l in pedido.lineas) _Linea(linea: l),
        const SizedBox(height: 16),
        ResumenTotales(totales: pedido.totales, yaHecho: true),
        const SizedBox(height: 24),
        Semantics(
          header: true,
          child: Text('Entrega y pago', style: tema.titleLarge),
        ),
        const SizedBox(height: 8),
        _Dato(etiqueta: 'Entrega', valor: pedido.tipoEntrega.texto),
        if (pedido.direccion != null)
          _Dato(
            etiqueta: pedido.direccion!.alias,
            valor: pedido.direccion!.resumen,
          ),
        _Dato(
          etiqueta: 'Pago',
          valor: [
            etiquetaEstadoPago(pedido.estadoPago),
            if (pedido.medioPago != null) etiquetaMedioPago(pedido.medioPago),
          ].join(' · '),
        ),
      ],
    );
  }
}

class _Linea extends StatelessWidget {
  const _Linea({required this.linea});

  final LineaPedido linea;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 52,
            child: PortadaLibro(
              titulo: linea.titulo,
              imagenUrl: linea.imagenUrl,
              radio: 6,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  linea.titulo,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: tema.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                ),
                Text(
                  '${linea.cantidad} × ${formatoMoneda(linea.precioUnitario)}',
                  style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Text(
            formatoMoneda(linea.subtotal),
            style: tema.titleSmall?.copyWith(
              color: c.acentoTexto,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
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
