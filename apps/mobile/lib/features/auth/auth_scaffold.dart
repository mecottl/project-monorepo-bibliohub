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

/// Mensaje de error del formulario (mismo estilo que el resto de la app).
class MensajeError extends StatelessWidget {
  const MensajeError(this.texto, {super.key});

  final String texto;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: c.errorFondo,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Semantics(
        liveRegion: true,
        child: Text(texto, style: TextStyle(color: c.errorTexto)),
      ),
    );
  }
}

/// Botón principal con indicador de carga; se desactiva mientras envía.
class BotonEnviar extends StatelessWidget {
  const BotonEnviar({
    super.key,
    required this.texto,
    required this.cargando,
    required this.alPulsar,
  });

  final String texto;
  final bool cargando;
  final VoidCallback alPulsar;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: cargando ? null : alPulsar,
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
      child: cargando
          ? const SizedBox(
              height: 20,
              width: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Text(texto),
    );
  }
}

/// Campo de contraseña con botón para mostrarla u ocultarla.
class CampoContrasena extends StatefulWidget {
  const CampoContrasena({
    super.key,
    required this.controlador,
    required this.validador,
    this.etiqueta = 'Contraseña',
    this.ayuda,
    this.alEnviar,
    this.nueva = false,
  });

  final TextEditingController controlador;
  final String? Function(String?) validador;
  final String etiqueta;
  final String? ayuda;
  final VoidCallback? alEnviar;
  final bool nueva;

  @override
  State<CampoContrasena> createState() => _CampoContrasenaState();
}

class _CampoContrasenaState extends State<CampoContrasena> {
  bool _oculta = true;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: widget.controlador,
      obscureText: _oculta,
      validator: widget.validador,
      autofillHints: [
        widget.nueva ? AutofillHints.newPassword : AutofillHints.password,
      ],
      textInputAction: widget.alEnviar == null
          ? TextInputAction.next
          : TextInputAction.done,
      onFieldSubmitted: widget.alEnviar == null
          ? null
          : (_) => widget.alEnviar!(),
      decoration: InputDecoration(
        labelText: widget.etiqueta,
        helperText: widget.ayuda,
        helperMaxLines: 2,
        suffixIcon: IconButton(
          tooltip: _oculta ? 'Mostrar contraseña' : 'Ocultar contraseña',
          icon: Icon(
            _oculta ? Icons.visibility_outlined : Icons.visibility_off_outlined,
          ),
          onPressed: () => setState(() => _oculta = !_oculta),
        ),
      ),
    );
  }
}
