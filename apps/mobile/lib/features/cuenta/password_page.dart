import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../core/validation/contrasena.dart';
import '../../domain/cuenta/cuenta_service.dart';
import '../../widgets/dialogos.dart';
import '../../widgets/formularios.dart';
import '../../widgets/mensaje_error.dart';

/// Cambio de contraseña con las mismas reglas de seguridad que el registro.
class PasswordPage extends ConsumerStatefulWidget {
  const PasswordPage({super.key});

  @override
  ConsumerState<PasswordPage> createState() => _PasswordPageState();
}

class _PasswordPageState extends ConsumerState<PasswordPage> {
  final _form = GlobalKey<FormState>();
  final _actual = TextEditingController();
  final _nueva = TextEditingController();
  final _repetir = TextEditingController();
  bool _guardando = false;
  String? _error;

  @override
  void dispose() {
    _actual.dispose();
    _nueva.dispose();
    _repetir.dispose();
    super.dispose();
  }

  Future<void> _guardar() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _guardando = true;
      _error = null;
    });
    try {
      final mensaje = await ref
          .read(cuentaApiProvider)
          .cambiarPassword(_actual.text, _nueva.text);
      if (!mounted) return;
      avisar(context, mensaje);
      Navigator.of(context).maybePop();
    } catch (e) {
      if (mounted) setState(() => _error = ApiException.desde(e).message);
    } finally {
      if (mounted) setState(() => _guardando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Cambiar contraseña')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Por seguridad se cerrarán tus sesiones en otros dispositivos.',
            style: tema.bodyMedium?.copyWith(color: context.colores.grisOscuro),
          ),
          const SizedBox(height: 16),
          if (_error != null) MensajeError(_error!),
          Form(
            key: _form,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                CampoContrasena(
                  controlador: _actual,
                  etiqueta: 'Contraseña actual',
                  validador: (v) => (v == null || v.isEmpty)
                      ? 'Escribe tu contraseña actual'
                      : null,
                ),
                const SizedBox(height: 16),
                CampoContrasena(
                  controlador: _nueva,
                  etiqueta: 'Contraseña nueva',
                  nueva: true,
                  ayuda: ayudaContrasena,
                  validador: validarContrasenaNueva,
                ),
                const SizedBox(height: 16),
                CampoContrasena(
                  controlador: _repetir,
                  etiqueta: 'Repite la contraseña nueva',
                  nueva: true,
                  alEnviar: _guardar,
                  validador: (v) =>
                      v == _nueva.text ? null : 'Las contraseñas no coinciden',
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          BotonEnviar(
            texto: 'Cambiar contraseña',
            cargando: _guardando,
            alPulsar: _guardar,
          ),
        ],
      ),
    );
  }
}
