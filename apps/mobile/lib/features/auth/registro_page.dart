import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/http/api_exception.dart';
import '../../core/validation/contrasena.dart';
import '../../domain/auth/auth_service.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';
import 'auth_scaffold.dart';

class RegistroPage extends ConsumerStatefulWidget {
  const RegistroPage({super.key});

  @override
  ConsumerState<RegistroPage> createState() => _RegistroPageState();
}

class _RegistroPageState extends ConsumerState<RegistroPage> {
  final _form = GlobalKey<FormState>();
  final _nombre = TextEditingController();
  final _telefono = TextEditingController();
  final _password = TextEditingController();
  bool _cargando = false;
  String? _error;

  @override
  void dispose() {
    _nombre.dispose();
    _telefono.dispose();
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
      await ref
          .read(authServiceProvider)
          .registrar(
            nombre: _nombre.text,
            telefono: _telefono.text,
            password: _password.text,
          );
      if (mounted) context.go('/');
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
      titulo: 'Crear cuenta',
      subtitulo: 'Para hacer tus pedidos y acumular puntos.',
      children: [
        if (_error != null) MensajeError(_error!),
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _nombre,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.name],
                decoration: const InputDecoration(labelText: 'Nombre'),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Escribe tu nombre'
                    : null,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _telefono,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.telephoneNumberNational],
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                maxLength: 10,
                decoration: const InputDecoration(
                  labelText: 'Teléfono',
                  helperText: '10 dígitos',
                  counterText: '',
                ),
                validator: validarTelefono,
              ),
              const SizedBox(height: 16),
              CampoContrasena(
                controlador: _password,
                nueva: true,
                ayuda: ayudaContrasena,
                alEnviar: _enviar,
                validador: validarContrasenaNueva,
              ),
              const SizedBox(height: 24),
              BotonEnviar(
                texto: 'Crear cuenta',
                cargando: _cargando,
                alPulsar: _enviar,
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        TextButton(
          onPressed: () => context.go('/login'),
          child: const Text('Ya tengo una cuenta'),
        ),
      ],
    );
  }
}
