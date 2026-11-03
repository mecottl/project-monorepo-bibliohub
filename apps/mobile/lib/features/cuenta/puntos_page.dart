import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/cuenta/cuenta.dart';
import '../../domain/cuenta/cuenta_service.dart';
import '../../widgets/error_reintento.dart';

/// Saldo de puntos, cómo se ganan y se usan, e historial de movimientos.
class PuntosPage extends ConsumerWidget {
  const PuntosPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final puntos = ref.watch(resumenPuntosProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Mis puntos')),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(resumenPuntosProvider);
          await ref
              .read(resumenPuntosProvider.future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: puntos.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ErrorReintento(
                mensaje: ApiException.desde(e).message,
                alReintentar: () => ref.invalidate(resumenPuntosProvider),
              ),
            ],
          ),
          data: (r) => _Contenido(resumen: r),
        ),
      ),
    );
  }
}

class _Contenido extends StatelessWidget {
  const _Contenido({required this.resumen});

  final ResumenPuntos resumen;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: c.superficie,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: c.beige),
          ),
          child: Column(
            children: [
              Text(
                'Tu saldo',
                style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
              ),
              const SizedBox(height: 4),
              Semantics(
                label: '${resumen.saldo} puntos',
                excludeSemantics: true,
                child: Text(
                  '${resumen.saldo}',
                  style: tema.displaySmall?.copyWith(
                    fontFamily: tema.bodyLarge?.fontFamily,
                    color: c.acentoTexto,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text('puntos', style: tema.bodyMedium),
              if (resumen.pesosPorPuntoCanjeado > 0) ...[
                const SizedBox(height: 12),
                Text(
                  'Cada punto descuenta ${formatoMoneda(resumen.pesosPorPuntoCanjeado)} '
                  'en tu próxima compra.',
                  textAlign: TextAlign.center,
                  style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                ),
              ],
              if (resumen.pesosPorPunto > 0)
                Text(
                  'Ganas 1 punto por cada ${formatoMoneda(resumen.pesosPorPunto)} que gastas.',
                  textAlign: TextAlign.center,
                  style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        Semantics(
          header: true,
          child: Text('Historial', style: tema.titleLarge),
        ),
        const SizedBox(height: 8),
        if (resumen.movimientos.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Text(
              'Aún no tienes movimientos. Aparecerán cuando compres.',
              style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
            ),
          )
        else
          for (final m in resumen.movimientos) _Movimiento(movimiento: m),
      ],
    );
  }
}

String _fecha(DateTime f) {
  final l = f.toLocal();
  return '${l.day.toString().padLeft(2, '0')}/${l.month.toString().padLeft(2, '0')}/${l.year}';
}

class _Movimiento extends StatelessWidget {
  const _Movimiento({required this.movimiento});

  final MovimientoPuntos movimiento;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final color = movimiento.esGanado ? c.exitoTexto : c.errorTexto;
    return Semantics(
      label:
          '${movimiento.descripcion}, ${movimiento.esGanado ? 'más' : 'menos'} '
          '${movimiento.puntos.abs()} puntos, ${_fecha(movimiento.fecha)}',
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(movimiento.descripcion, style: tema.bodyLarge),
                  Text(
                    _fecha(movimiento.fecha),
                    style: tema.bodySmall?.copyWith(color: c.grisOscuro),
                  ),
                ],
              ),
            ),
            Text(
              movimiento.puntosConSigno,
              style: tema.titleMedium?.copyWith(
                color: color,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
