import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import '../../domain/cuenta/cuenta.dart';
import '../../domain/cuenta/cuenta_service.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';

/// Nombre y correo. El teléfono es el usuario de la cuenta: se muestra, no se edita.
class PerfilPage extends ConsumerWidget {
  const PerfilPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final perfil = ref.watch(perfilProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Datos personales')),
      body: perfil.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            ErrorReintento(
              mensaje: ApiException.desde(e).message,
              alReintentar: () => ref.invalidate(perfilProvider),
            ),
          ],
        ),
        data: (p) => _Formulario(perfil: p),
      ),
    );
  }
}

class _Formulario extends ConsumerStatefulWidget {
  const _Formulario({required this.perfil});

  final Perfil perfil;

  @override
  ConsumerState<_Formulario> createState() => _FormularioState();
}

class _FormularioState extends ConsumerState<_Formulario> {
  final _form = GlobalKey<FormState>();
  late final _nombre = TextEditingController(text: widget.perfil.nombre ?? '');
  late final _correo = TextEditingController(text: widget.perfil.email ?? '');
  bool _guardando = false;
  String? _error;

  @override
  void dispose() {
    _nombre.dispose();
    _correo.dispose();
    super.dispose();
  }

  bool get _cambio =>
      _nombre.text.trim() != (widget.perfil.nombre ?? '') ||
      _correo.text.trim() != (widget.perfil.email ?? '');

  Future<void> _guardar() async {
    if (!_form.currentState!.validate()) return;
    final nombre = _nombre.text.trim();
    final correo = _correo.text.trim();
    setState(() {
      _guardando = true;
      _error = null;
    });
    try {
      await ref
          .read(cuentaApiProvider)
          .actualizarPerfil(
            nombre: nombre != (widget.perfil.nombre ?? '') && nombre.isNotEmpty
                ? nombre
                : null,
            email: correo != (widget.perfil.email ?? '') && correo.isNotEmpty
                ? correo
                : null,
          );
      ref.invalidate(perfilProvider);
      if (!mounted) return;
      avisar(context, 'Datos actualizados');
      Navigator.of(context).maybePop();
    } catch (e) {
      if (mounted) setState(() => _error = ApiException.desde(e).message);
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (_error != null) MensajeError(_error!),
        Form(
          key: _form,
          onChanged: () => setState(() {}),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _nombre,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.name],
                maxLength: 120,
                decoration: const InputDecoration(
                  labelText: 'Nombre',
                  counterText: '',
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _correo,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.email],
                maxLength: 150,
                decoration: const InputDecoration(
                  labelText: 'Correo',
                  counterText: '',
                ),
                validator: (v) =>
                    (v == null ||
                        v.trim().isEmpty ||
                        RegExp(
                          r'^[^@\s]+@[^@\s]+\.[^@\s]+$',
                        ).hasMatch(v.trim()))
                    ? null
                    : 'Escribe un correo válido',
              ),
              const SizedBox(height: 16),
              TextFormField(
                initialValue: widget.perfil.telefono,
                enabled: false,
                decoration: const InputDecoration(
                  labelText: 'Teléfono',
                  helperText: 'Es tu usuario para iniciar sesión.',
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        BotonEnviar(
          texto: 'Guardar cambios',
          cargando: _guardando,
          alPulsar: _cambio ? _guardar : null,
        ),
      ],
    );
  }
}
