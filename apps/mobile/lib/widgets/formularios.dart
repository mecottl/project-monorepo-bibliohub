import 'package:flutter/material.dart';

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
  final VoidCallback? alPulsar;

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
