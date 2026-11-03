import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/auth/auth_service.dart';
import '../../domain/cuenta/cuenta.dart';
import '../../domain/cuenta/cuenta_service.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/error_reintento.dart';

/// Inicio de "Mi cuenta": quién es el cliente, su saldo de puntos y los accesos a
/// sus datos, direcciones, tarjetas y contraseña.
class CuentaPage extends ConsumerWidget {
  const CuentaPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final perfil = ref.watch(perfilProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Mi cuenta')),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(perfilProvider);
          await ref
              .read(perfilProvider.future)
              .then<void>((_) {}, onError: (_) {});
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
          children: [
            perfil.when(
              loading: () => const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(child: CircularProgressIndicator()),
              ),
              error: (e, _) => ErrorReintento(
                mensaje: ApiException.desde(e).message,
                alReintentar: () => ref.invalidate(perfilProvider),
              ),
              data: (p) => _Encabezado(perfil: p),
            ),
            const SizedBox(height: 20),
            const _Opcion(
              icono: Icons.receipt_long_outlined,
              titulo: 'Mis pedidos',
              subtitulo: 'Seguimiento e historial de compras',
              ruta: '/cuenta/pedidos',
            ),
            const _Opcion(
              icono: Icons.favorite_border,
              titulo: 'Lista de deseos',
              subtitulo: 'Libros que quieres comprar después',
              ruta: '/cuenta/deseos',
            ),
            const _Opcion(
              icono: Icons.person_outline,
              titulo: 'Datos personales',
              subtitulo: 'Nombre y correo',
              ruta: '/cuenta/perfil',
            ),
            const _Opcion(
              icono: Icons.stars_outlined,
              titulo: 'Mis puntos',
              subtitulo: 'Saldo e historial',
              ruta: '/cuenta/puntos',
            ),
            const _Opcion(
              icono: Icons.location_on_outlined,
              titulo: 'Direcciones',
              subtitulo: 'Tus lugares de entrega',
              ruta: '/cuenta/direcciones',
            ),
            const _Opcion(
              icono: Icons.credit_card_outlined,
              titulo: 'Tarjetas guardadas',
              subtitulo: 'Predeterminada y eliminar',
              ruta: '/cuenta/tarjetas',
            ),
            const _Opcion(
              icono: Icons.lock_outline,
              titulo: 'Cambiar contraseña',
              ruta: '/cuenta/password',
            ),
            const Divider(height: 32),
            ListTile(
              leading: const Icon(Icons.logout),
              title: const Text('Cerrar sesión'),
              minVerticalPadding: 12,
              onTap: () => _cerrarSesion(context, ref, entodos: false),
            ),
            ListTile(
              leading: const Icon(Icons.devices_other_outlined),
              title: const Text('Cerrar sesión en todos los dispositivos'),
              minVerticalPadding: 12,
              onTap: () => _cerrarSesion(context, ref, entodos: true),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _cerrarSesion(
    BuildContext context,
    WidgetRef ref, {
    required bool entodos,
  }) async {
    if (entodos &&
        !await confirmar(
          context,
          titulo: '¿Cerrar sesión en todos los dispositivos?',
          mensaje: 'Tendrás que volver a iniciar sesión en cada uno.',
          accion: 'Cerrar sesiones',
        )) {
      return;
    }
    if (!context.mounted) return;
    final auth = ref.read(authServiceProvider);
    final router = GoRouter.of(context);
    try {
      if (entodos) {
        await auth.cerrarSesionEnTodos();
      } else {
        await auth.cerrarSesion();
      }
      router.go('/');
    } catch (e) {
      if (context.mounted) avisar(context, ApiException.desde(e).message);
    }
  }
}

class _Encabezado extends StatelessWidget {
  const _Encabezado({required this.perfil});

  final Perfil perfil;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    final inicial = perfil.nombreVisible.characters.first.toUpperCase();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 30,
              backgroundColor: c.beige,
              child: Text(
                inicial,
                style: tema.headlineSmall?.copyWith(color: c.acentoTexto),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      perfil.nombreVisible,
                      style: tema.titleLarge,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  Text(
                    perfil.telefono,
                    style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                  ),
                  if (perfil.email != null)
                    Text(
                      perfil.email!,
                      style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Material(
          color: c.superficie,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: c.beige),
          ),
          child: InkWell(
            onTap: () => context.push('/cuenta/puntos'),
            borderRadius: BorderRadius.circular(12),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Icon(Icons.stars, color: c.cafeMedio),
                  const SizedBox(width: 12),
                  Expanded(child: Text('Tus puntos', style: tema.titleMedium)),
                  Text(
                    '${perfil.puntosSaldo}',
                    style: tema.headlineSmall?.copyWith(
                      fontFamily: tema.bodyLarge?.fontFamily,
                      color: c.acentoTexto,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(width: 4),
                  const Icon(Icons.chevron_right),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Opcion extends StatelessWidget {
  const _Opcion({
    required this.icono,
    required this.titulo,
    required this.ruta,
    this.subtitulo,
  });

  final IconData icono;
  final String titulo;
  final String? subtitulo;
  final String ruta;

  @override
  Widget build(BuildContext context) => ListTile(
    leading: Icon(icono),
    title: Text(titulo),
    subtitle: subtitulo == null ? null : Text(subtitulo!),
    trailing: const Icon(Icons.chevron_right),
    minVerticalPadding: 12,
    onTap: () => context.push(ruta),
  );
}
