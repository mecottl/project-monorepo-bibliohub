import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../domain/auth/auth_service.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';
import 'auth_scaffold.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key, this.volverA});

  /// Ruta a la que regresar tras iniciar sesión (por ejemplo el pago); por omisión, el inicio.
  final String? volverA;

  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  final _form = GlobalKey<FormState>();
  final _identificador = TextEditingController();
  final _password = TextEditingController();
  bool _cargando = false;
  String? _error;

  @override
  void dispose() {
    _identificador.dispose();
    _password.dispose();
    super.dispose();
  }

  String get _destino {
    final v = widget.volverA;
    return v != null && v.startsWith('/') && !v.startsWith('//') ? v : '/';
  }

  Future<void> _enviar() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _cargando = true;
      _error = null;
    });
    try {
      await ref
          .read(authServiceProvider)
          .login(_identificador.text, _password.text);
      if (mounted) context.go(_destino);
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
      titulo: 'Iniciar sesión',
      subtitulo: 'Entra con tu teléfono y tu contraseña.',
      children: [
        if (_error != null) MensajeError(_error!),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _identificador,
                keyboardType: TextInputType.text,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.username],
                decoration: const InputDecoration(labelText: 'Teléfono'),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Escribe tu teléfono'
                    : null,
              ),
              const SizedBox(height: 16),
              CampoContrasena(
                controlador: _password,
                alEnviar: _enviar,
                validador: (v) => (v == null || v.length < 4)
                    ? 'La contraseña debe tener al menos 4 caracteres'
                    : null,
              ),
              const SizedBox(height: 24),
              BotonEnviar(
                texto: 'Entrar',
                cargando: _cargando,
                alPulsar: _enviar,
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        TextButton(
          onPressed: () => context.push('/recuperar'),
          child: const Text('¿Olvidaste tu contraseña?'),
        ),
        TextButton(
          onPressed: () => context.push('/registro'),
          child: const Text('Crear una cuenta'),
        ),
      ],
    );
  }
}
