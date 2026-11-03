import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Marco común de las pantallas de acceso: logo, título, formulario y enlaces.
class AuthScaffold extends StatelessWidget {
  const AuthScaffold({
    super.key,
    required this.titulo,
    required this.children,
    this.subtitulo,
  });

  final String titulo;
  final String? subtitulo;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context);
    final logo = tema.brightness == Brightness.dark
        ? 'assets/images/logo_blanco.png'
        : 'assets/images/logo.png';
    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Image.asset(logo, height: 48, excludeFromSemantics: true),
                  const SizedBox(height: 24),
                  Semantics(
                    header: true,
                    child: Text(titulo, style: tema.textTheme.headlineMedium),
                  ),
                  if (subtitulo != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      subtitulo!,
                      style: tema.textTheme.bodyMedium?.copyWith(
                        color: context.colores.grisOscuro,
                      ),
                    ),
                  ],
                  const SizedBox(height: 24),
                  ...children,
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
