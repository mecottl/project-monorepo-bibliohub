import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/catalogo/catalogo_service.dart';
import '../../domain/catalogo/filtros_catalogo.dart';
import '../../domain/catalogo/libros_paginados.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/libro_card.dart';
import 'filtros_sheet.dart';

/// Catálogo completo: búsqueda, categorías, filtros y scroll infinito.
class CatalogoPage extends ConsumerStatefulWidget {
  const CatalogoPage({super.key, this.busqueda = '', this.categoriaId});

  final String busqueda;
  final String? categoriaId;

  @override
  ConsumerState<CatalogoPage> createState() => _CatalogoPageState();
}

class _CatalogoPageState extends ConsumerState<CatalogoPage> {
  final _scroll = ScrollController();
  late final _buscador = TextEditingController(text: widget.busqueda);
  late FiltrosCatalogo _filtros = FiltrosCatalogo(
    busqueda: widget.busqueda,
    categoriaId: widget.categoriaId,
  );

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_alDesplazar);
  }

  // La pestaña del catálogo sigue viva: si llega otra búsqueda o categoría desde el
  // inicio, se aplica.
  @override
  void didUpdateWidget(CatalogoPage anterior) {
    super.didUpdateWidget(anterior);
    if (widget.busqueda != anterior.busqueda ||
        widget.categoriaId != anterior.categoriaId) {
      _buscador.text = widget.busqueda;
      _aplicar(
        FiltrosCatalogo(
          busqueda: widget.busqueda,
          categoriaId: widget.categoriaId,
        ),
      );
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    _buscador.dispose();
    super.dispose();
  }

  void _alDesplazar() {
    if (_scroll.position.extentAfter < 400) {
      ref.read(librosPaginadosProvider(_filtros).notifier).cargarMas();
    }
  }

  void _aplicar(FiltrosCatalogo nuevos) {
    setState(() => _filtros = nuevos);
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  Future<void> _abrirFiltros() async {
    final nuevos = await mostrarFiltros(context, _filtros);
    if (nuevos != null) _aplicar(nuevos);
  }

  @override
  Widget build(BuildContext context) {
    final resultado = ref.watch(librosPaginadosProvider(_filtros));
    final categorias = ref.watch(categoriasProvider);
    final c = context.colores;
    final tema = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Catálogo'),
        actions: [
          IconButton(
            tooltip: _filtros.activos == 0
                ? 'Filtros'
                : 'Filtros (${_filtros.activos} activos)',
            onPressed: _abrirFiltros,
            icon: Badge(
              isLabelVisible: _filtros.activos > 0,
              label: Text('${_filtros.activos}'),
              child: const Icon(Icons.tune),
            ),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(librosPaginadosProvider(_filtros));
          await ref
              .read(librosPaginadosProvider(_filtros).future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: CustomScrollView(
          controller: _scroll,
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              sliver: SliverToBoxAdapter(
                child: TextField(
                  controller: _buscador,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (q) => _aplicar(_filtros.copyWith(busqueda: q)),
                  decoration: InputDecoration(
                    hintText: 'Busca por título, autor o ISBN',
                    prefixIcon: const Icon(Icons.search),
                    suffixIcon: _buscador.text.isEmpty
                        ? null
                        : IconButton(
                            tooltip: 'Borrar búsqueda',
                            icon: const Icon(Icons.close),
                            onPressed: () {
                              _buscador.clear();
                              _aplicar(_filtros.copyWith(busqueda: ''));
                            },
                          ),
                  ),
                  onChanged: (_) => setState(() {}),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 56,
                child: categorias.maybeWhen(
                  data: (lista) => ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: const Text('Todas'),
                          selected: _filtros.categoriaId == null,
                          onSelected: (_) => _aplicar(
                            _filtros.copyWith(categoriaId: () => null),
                          ),
                        ),
                      ),
                      // La categoría elegida va primero para que siempre se vea seleccionada.
                      for (final categoria in [
                        ...lista.where((c) => c.id == _filtros.categoriaId),
                        ...lista.where((c) => c.id != _filtros.categoriaId),
                      ])
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(categoria.nombre),
                            selected: _filtros.categoriaId == categoria.id,
                            onSelected: (_) => _aplicar(
                              _filtros.copyWith(
                                categoriaId: () => categoria.id,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  orElse: () => const SizedBox.shrink(),
                ),
              ),
            ),
            ...resultado.when(
              loading: () => [
                const SliverFillRemaining(
                  hasScrollBody: false,
                  child: Center(child: CircularProgressIndicator()),
                ),
              ],
              error: (error, _) => [
                SliverPadding(
                  padding: const EdgeInsets.all(16),
                  sliver: SliverToBoxAdapter(
                    child: ErrorReintento(
                      mensaje: ApiException.desde(error).message,
                      alReintentar: () =>
                          ref.invalidate(librosPaginadosProvider(_filtros)),
                    ),
                  ),
                ),
              ],
              data: (pagina) => pagina.libros.isEmpty
                  ? [
                      SliverFillRemaining(
                        hasScrollBody: false,
                        child: _SinResultados(
                          alLimpiar: () {
                            _buscador.clear();
                            _aplicar(const FiltrosCatalogo());
                          },
                        ),
                      ),
                    ]
                  : [
                      SliverPadding(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                        sliver: SliverToBoxAdapter(
                          child: Text(
                            pagina.total == 1
                                ? '1 libro'
                                : '${pagina.total} libros',
                            style: tema.textTheme.bodyMedium?.copyWith(
                              color: c.grisOscuro,
                            ),
                          ),
                        ),
                      ),
                      SliverPadding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        sliver: SliverLayoutBuilder(
                          builder: (context, restricciones) {
                            const separacion = 14.0;
                            final columnas =
                                (restricciones.crossAxisExtent / 180)
                                    .floor()
                                    .clamp(2, 6);
                            final ancho =
                                (restricciones.crossAxisExtent -
                                    separacion * (columnas - 1)) /
                                columnas;
                            return SliverGrid.builder(
                              gridDelegate:
                                  SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: columnas,
                                    mainAxisSpacing: 20,
                                    crossAxisSpacing: separacion,
                                    mainAxisExtent: alturaLibroCard(
                                      context,
                                      ancho,
                                    ),
                                  ),
                              itemCount: pagina.libros.length,
                              itemBuilder: (_, i) => LibroCard(
                                libro: pagina.libros[i],
                                alPulsar: () => context.push(
                                  '/libro/${pagina.libros[i].id}',
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                      SliverToBoxAdapter(
                        child: _Pie(
                          pagina: pagina,
                          alReintentar: () => ref
                              .read(librosPaginadosProvider(_filtros).notifier)
                              .cargarMas(),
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

class _Pie extends StatelessWidget {
  const _Pie({required this.pagina, required this.alReintentar});

  final CatalogoPaginado pagina;
  final VoidCallback alReintentar;

  @override
  Widget build(BuildContext context) {
    if (pagina.errorAlCargarMas != null) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: ErrorReintento(
          mensaje: pagina.errorAlCargarMas!,
          alReintentar: alReintentar,
        ),
      );
    }
    if (pagina.hayMas) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    return const SizedBox(height: 32);
  }
}

class _SinResultados extends StatelessWidget {
  const _SinResultados({required this.alLimpiar});

  final VoidCallback alLimpiar;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.search_off, size: 48, color: context.colores.grisClaro),
          const SizedBox(height: 12),
          Text(
            'No encontramos libros con esos filtros.',
            textAlign: TextAlign.center,
            style: tema.titleMedium,
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: alLimpiar,
            child: const Text('Limpiar búsqueda y filtros'),
          ),
        ],
      ),
    );
  }
}
