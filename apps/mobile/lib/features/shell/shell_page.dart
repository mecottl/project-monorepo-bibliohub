import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../domain/carrito/carrito_provider.dart';

/// Marco con la barra de navegación inferior: Inicio, Catálogo, Carrito (con la
/// cantidad de unidades en una insignia) y Cuenta. Cada pestaña conserva su estado.
class ShellPage extends ConsumerWidget {
  const ShellPage({super.key, required this.navegacion});

  final StatefulNavigationShell navegacion;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final enCarrito = ref.watch(cantidadEnCarritoProvider);
    return Scaffold(
      body: navegacion,
      bottomNavigationBar: NavigationBar(
        selectedIndex: navegacion.currentIndex,
        onDestinationSelected: (i) => navegacion.goBranch(
          i,
          initialLocation: i == navegacion.currentIndex,
        ),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home),
            label: 'Inicio',
          ),
          const NavigationDestination(
            icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book),
            label: 'Catálogo',
          ),
          NavigationDestination(
            icon: _IconoCarrito(cantidad: enCarrito, relleno: false),
            selectedIcon: _IconoCarrito(cantidad: enCarrito, relleno: true),
            label: 'Carrito',
            tooltip: enCarrito == 0
                ? 'Carrito'
                : 'Carrito, $enCarrito ${enCarrito == 1 ? 'unidad' : 'unidades'}',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'Cuenta',
          ),
        ],
      ),
    );
  }
}

class _IconoCarrito extends StatelessWidget {
  const _IconoCarrito({required this.cantidad, required this.relleno});

  final int cantidad;
  final bool relleno;

  @override
  Widget build(BuildContext context) => Badge(
    isLabelVisible: cantidad > 0,
    label: Text(cantidad > 99 ? '99+' : '$cantidad'),
    child: Icon(relleno ? Icons.shopping_cart : Icons.shopping_cart_outlined),
  );
}
