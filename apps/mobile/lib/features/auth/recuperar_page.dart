import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../domain/auth/auth_service.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';
import 'auth_scaffold.dart';

class RecuperarPage extends ConsumerStatefulWidget {
  const RecuperarPage({super.key});

  @override
  ConsumerState<RecuperarPage> createState() => _RecuperarPageState();
}

class _RecuperarPageState extends ConsumerState<RecuperarPage> {
  final _form = GlobalKey<FormState>();
  final _identificador = TextEditingController();
  bool _cargando = false;
  String? _error;
  String? _exito;

  @override
  void dispose() {
    _identificador.dispose();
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
          .recuperarPassword(_identificador.text);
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
      titulo: 'Recuperar contraseña',
      subtitulo: 'Te enviaremos un enlace con un código para crear una nueva.',
      children: [
        if (_error != null) MensajeError(_error!),
        if (_exito != null) ...[
          Semantics(
            liveRegion: true,
            child: Text(_exito!, style: Theme.of(context).textTheme.bodyLarge),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () => context.go('/restablecer'),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(48),
            ),
            child: const Text('Ya tengo el código'),
          ),
        ] else
          Form(
            key: _form,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  controller: _identificador,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: (_) => _enviar(),
                  decoration: const InputDecoration(
                    labelText: 'Teléfono o correo',
                  ),
                  validator: (v) => (v == null || v.trim().isEmpty)
                      ? 'Escribe tu teléfono o correo'
                      : null,
                ),
                const SizedBox(height: 24),
                BotonEnviar(
                  texto: 'Enviar enlace',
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
