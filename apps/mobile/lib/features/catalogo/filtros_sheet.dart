import 'package:flutter/material.dart';

import '../../domain/catalogo/filtros_catalogo.dart';

/// Hoja inferior con orden, rango de precio y disponibilidad. Devuelve los
/// filtros nuevos al aplicar, o `null` si se cierra sin aplicar.
Future<FiltrosCatalogo?> mostrarFiltros(
  BuildContext context,
  FiltrosCatalogo actuales,
) => showModalBottomSheet<FiltrosCatalogo>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (_) => _FiltrosSheet(actuales: actuales),
);

class _FiltrosSheet extends StatefulWidget {
  const _FiltrosSheet({required this.actuales});

  final FiltrosCatalogo actuales;

  @override
  State<_FiltrosSheet> createState() => _FiltrosSheetState();
}

class _FiltrosSheetState extends State<_FiltrosSheet> {
  late OrdenCatalogo _orden = widget.actuales.orden;
  late bool _soloDisponibles = widget.actuales.soloDisponibles;
  late final _min = TextEditingController(
    text: _texto(widget.actuales.precioMin),
  );
  late final _max = TextEditingController(
    text: _texto(widget.actuales.precioMax),
  );
  String? _errorPrecio;

  static String _texto(double? v) =>
      v == null ? '' : (v == v.roundToDouble() ? '${v.toInt()}' : '$v');

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  void _aplicar() {
    final min = double.tryParse(_min.text.trim());
    final max = double.tryParse(_max.text.trim());
    if (min != null && max != null && min > max) {
      setState(() => _errorPrecio = 'El mínimo no puede superar al máximo');
      return;
    }
    Navigator.pop(
      context,
      widget.actuales.copyWith(
        orden: _orden,
        precioMin: () => min,
        precioMax: () => max,
        soloDisponibles: _soloDisponibles,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        0,
        20,
        20 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              header: true,
              child: Text('Filtros', style: tema.headlineSmall),
            ),
            const SizedBox(height: 16),
            Text('Ordenar por', style: tema.titleSmall),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final o in OrdenCatalogo.values)
                  ChoiceChip(
                    label: Text(o.texto),
                    selected: _orden == o,
                    onSelected: (_) => setState(() => _orden = o),
                  ),
              ],
            ),
            const SizedBox(height: 20),
            Text('Precio', style: tema.titleSmall),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _min,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: const InputDecoration(
                      labelText: 'Mínimo',
                      prefixText: r'$ ',
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: _max,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: const InputDecoration(
                      labelText: 'Máximo',
                      prefixText: r'$ ',
                    ),
                  ),
                ),
              ],
            ),
            if (_errorPrecio != null)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    _errorPrecio!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 8),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Solo disponibles'),
              value: _soloDisponibles,
              onChanged: (v) => setState(() => _soloDisponibles = v),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(
                      context,
                      FiltrosCatalogo(
                        busqueda: widget.actuales.busqueda,
                        categoriaId: widget.actuales.categoriaId,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: const Text('Limpiar'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    onPressed: _aplicar,
                    style: FilledButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: const Text('Aplicar'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
