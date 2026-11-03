import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../core/validation/contrasena.dart';
import '../../domain/auth/auth_service.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';
import 'auth_scaffold.dart';

/// El correo trae un enlace `.../reset-password?token=…`; aquí se pega el código
/// (o llega prellenado si la ruta recibe `?token=`).
class RestablecerPage extends ConsumerStatefulWidget {
  const RestablecerPage({super.key, this.token = ''});

  final String token;

  @override
  ConsumerState<RestablecerPage> createState() => _RestablecerPageState();
}

class _RestablecerPageState extends ConsumerState<RestablecerPage> {
  final _form = GlobalKey<FormState>();
  late final _token = TextEditingController(text: widget.token);
  final _password = TextEditingController();
  bool _cargando = false;
  String? _error;
  String? _exito;

  @override
  void dispose() {
    _token.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      final mensaje = await ref
          .read(authServiceProvider)
          .restablecerPassword(_token.text, _password.text);
      if (!mounted) return;
      setState(() {
        _exito = mensaje;
        _cargando = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = ApiException.desde(e).message;
        _cargando = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthScaffold(
      titulo: 'Nueva contraseña',
      subtitulo: 'Pega el código del correo y elige una contraseña nueva.',
      children: [
        if (_error != null) MensajeError(_error!),
        if (_exito != null) ...[
          Semantics(
            liveRegion: true,
            child: Text(_exito!, style: Theme.of(context).textTheme.bodyLarge),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () => context.go('/login'),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(48),
            ),
            child: const Text('Iniciar sesión'),
          ),
        ] else
          Form(
            key: _form,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  controller: _token,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(
                    labelText: 'Código del correo',
                  ),
                  validator: (v) => (v == null || v.trim().isEmpty)
                      ? 'Escribe el código del correo'
                      : null,
                ),
                const SizedBox(height: 16),
                CampoContrasena(
                  controlador: _password,
                  etiqueta: 'Contraseña nueva',
                  nueva: true,
                  ayuda: ayudaContrasena,
                  alEnviar: _enviar,
                  validador: validarContrasenaNueva,
                ),
                const SizedBox(height: 24),
                BotonEnviar(
                  texto: 'Guardar contraseña',
                  cargando: _cargando,
                  alPulsar: _enviar,
                ),
              ],
            ),
          ),
        const SizedBox(height: 8),
        TextButton(
          onPressed: () => context.go('/login'),
          child: const Text('Volver a iniciar sesión'),
        ),
      ],
    );
  }
}
