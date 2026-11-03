import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/auth/auth_service.dart';
import '../../domain/catalogo/catalogo_service.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/libro_card.dart';

/// Portada: buscador, categorías y los libros destacados.
class InicioPage extends ConsumerWidget {
  const InicioPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categorias = ref.watch(categoriasProvider);
    final destacados = ref.watch(destacadosProvider);
    final haySesion = ref.watch(sesionProvider);
    final c = context.colores;
    final tema = Theme.of(context);
    final logo = tema.brightness == Brightness.dark
        ? 'assets/images/logo_blanco.png'
        : 'assets/images/logo.png';

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Image.asset(logo, height: 32, excludeFromSemantics: true),
            const SizedBox(width: 10),
            Text('BiblioHub', style: tema.textTheme.titleLarge),
          ],
        ),
        actions: [
          if (haySesion)
            PopupMenuButton<_Accion>(
              tooltip: 'Mi cuenta',
              icon: const Icon(Icons.account_circle_outlined),
              onSelected: (a) => switch (a) {
                _Accion.salir => ref.read(authServiceProvider).cerrarSesion(),
                _Accion.salirEnTodos => _salirEnTodos(context, ref),
              },
              itemBuilder: (_) => const [
                PopupMenuItem(
                  value: _Accion.salir,
                  child: Text('Cerrar sesión'),
                ),
                PopupMenuItem(
                  value: _Accion.salirEnTodos,
                  child: Text('Cerrar sesión en todos los dispositivos'),
                ),
              ],
            )
          else
            TextButton(
              onPressed: () => context.push('/login'),
              child: const Text('Iniciar sesión'),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(categoriasProvider);
          ref.invalidate(destacadosProvider);
          // Los errores ya se muestran en cada sección; aquí solo se espera.
          await Future.wait([
            ref
                .read(categoriasProvider.future)
                .then<void>((_) {}, onError: (_) {}),
            ref
                .read(destacadosProvider.future)
                .then<void>((_) {}, onError: (_) {}),
          ]);
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
          children: [
            _CampoBusqueda(
              alBuscar: (q) => context.push(
                Uri(path: '/catalogo', queryParameters: {'q': q}).toString(),
              ),
            ),
            const SizedBox(height: 24),
            const _Titulo(sobre: 'EXPLORA', titulo: 'Categorías'),
            const SizedBox(height: 12),
            categorias.when(
              loading: () => const _Cargando(alto: 48),
              error: (error, _) => ErrorReintento(
                mensaje: ApiException.desde(error).message,
                alReintentar: () => ref.invalidate(categoriasProvider),
              ),
              data: (lista) => lista.isEmpty
                  ? Text(
                      'Aún no hay categorías.',
                      style: tema.textTheme.bodyLarge?.copyWith(
                        color: c.grisOscuro,
                      ),
                    )
                  : Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final categoria in lista)
                          ActionChip(
                            label: Text(categoria.nombre),
                            onPressed: () => context.push(
                              Uri(
                                path: '/catalogo',
                                queryParameters: {'categoria': categoria.id},
                              ).toString(),
                            ),
                          ),
                      ],
                    ),
            ),
            const SizedBox(height: 32),
            const _Titulo(sobre: 'CATÁLOGO', titulo: 'Destacados'),
            const SizedBox(height: 12),
            destacados.when(
              loading: () => const _Cargando(alto: 260),
              error: (error, _) => ErrorReintento(
                mensaje: ApiException.desde(error).message,
                alReintentar: () => ref.invalidate(destacadosProvider),
              ),
              data: (libros) => libros.isEmpty
                  ? Text(
                      'Aún no hay libros en el catálogo.',
                      style: tema.textTheme.bodyLarge?.copyWith(
                        color: c.grisOscuro,
                      ),
                    )
                  : SizedBox(
                      height: alturaLibroCard(context, 140),
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: libros.length,
                        separatorBuilder: (_, _) => const SizedBox(width: 14),
                        itemBuilder: (_, i) => SizedBox(
                          width: 140,
                          child: LibroCard(
                            libro: libros[i],
                            alPulsar: () =>
                                context.push('/libro/${libros[i].id}'),
                          ),
                        ),
                      ),
                    ),
            ),
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () => context.push('/catalogo'),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(48),
              ),
              child: const Text('Ver todo el catálogo'),
            ),
          ],
        ),
      ),
    );
  }
}

enum _Accion { salir, salirEnTodos }

Future<void> _salirEnTodos(BuildContext context, WidgetRef ref) async {
  final mensajero = ScaffoldMessenger.of(context);
  try {
    await ref.read(authServiceProvider).cerrarSesionEnTodos();
  } catch (e) {
    mensajero.showSnackBar(
      SnackBar(content: Text(ApiException.desde(e).message)),
    );
  }
}

class _Titulo extends StatelessWidget {
  const _Titulo({required this.sobre, required this.titulo});

  final String sobre;
  final String titulo;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          sobre,
          style: tema.labelMedium?.copyWith(
            color: context.colores.moradoTexto,
            letterSpacing: 1.6,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 2),
        Semantics(header: true, child: Text(titulo, style: tema.headlineSmall)),
      ],
    );
  }
}

class _Cargando extends StatelessWidget {
  const _Cargando({required this.alto});

  final double alto;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: alto,
    child: const Center(child: CircularProgressIndicator()),
  );
}

/// Campo que lleva al catálogo con el texto escrito (título, autor o ISBN).
class _CampoBusqueda extends StatefulWidget {
  const _CampoBusqueda({required this.alBuscar});

  final ValueChanged<String> alBuscar;

  @override
  State<_CampoBusqueda> createState() => _CampoBusquedaState();
}

class _CampoBusquedaState extends State<_CampoBusqueda> {
  final _controlador = TextEditingController();

  @override
  void dispose() {
    _controlador.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _controlador,
      textInputAction: TextInputAction.search,
      onSubmitted: (q) {
        widget.alBuscar(q.trim());
        _controlador.clear();
      },
      decoration: const InputDecoration(
        hintText: 'Busca por título, autor o ISBN',
        prefixIcon: Icon(Icons.search),
      ),
    );
  }
}
