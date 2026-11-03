import 'package:flutter/material.dart';

import '../domain/pedidos/checkout.dart';

/// Campos de una dirección de envío. Los usa el cliente (en una hoja que se guarda en
/// su cuenta) y el invitado (en línea, sin guardarse).
class DireccionControlador {
  DireccionControlador();

  /// Formulario precargado con una dirección existente (para editarla).
  DireccionControlador.desde(Direccion d) {
    alias.text = d.alias;
    calle.text = d.calle;
    colonia.text = d.colonia ?? '';
    ciudad.text = d.ciudad;
    estado.text = d.estado;
    codigoPostal.text = d.codigoPostal;
    referencias.text = d.referencias ?? '';
  }

  final formKey = GlobalKey<FormState>();
  final alias = TextEditingController();
  final calle = TextEditingController();
  final colonia = TextEditingController();
  final ciudad = TextEditingController();
  final estado = TextEditingController();
  final codigoPostal = TextEditingController();
  final referencias = TextEditingController();

  /// `null` si falta algún dato obligatorio (los errores quedan visibles en el formulario).
  NuevaDireccion? validar() {
    if (!(formKey.currentState?.validate() ?? false)) return null;
    return NuevaDireccion(
      alias: alias.text,
      calle: calle.text,
      colonia: colonia.text,
      ciudad: ciudad.text,
      estado: estado.text,
      codigoPostal: codigoPostal.text,
      referencias: referencias.text,
    );
  }

  void dispose() {
    for (final c in [
      alias,
      calle,
      colonia,
      ciudad,
      estado,
      codigoPostal,
      referencias,
    ]) {
      c.dispose();
    }
  }
}

String? _obligatorio(String? v, String mensaje) =>
    (v == null || v.trim().isEmpty) ? mensaje : null;

class CamposDireccion extends StatelessWidget {
  const CamposDireccion({
    super.key,
    required this.controlador,
    this.conAlias = false,
  });

  final DireccionControlador controlador;

  /// Pide un nombre para la dirección ("Casa", "Trabajo"…); solo en la libreta de la cuenta.
  final bool conAlias;

  @override
  Widget build(BuildContext context) {
    return Form(
      key: controlador.formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (conAlias) ...[
            TextFormField(
              controller: controlador.alias,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              maxLength: 60,
              decoration: const InputDecoration(
                labelText: 'Nombre (opcional)',
                hintText: 'Casa, Trabajo…',
                counterText: '',
              ),
            ),
            const SizedBox(height: 12),
          ],
          TextFormField(
            controller: controlador.calle,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.streetAddressLine1],
            maxLength: 200,
            decoration: const InputDecoration(
              labelText: 'Calle y número',
              counterText: '',
            ),
            validator: (v) => _obligatorio(v, 'Escribe la calle y el número'),
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: controlador.colonia,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            maxLength: 120,
            decoration: const InputDecoration(
              labelText: 'Colonia (opcional)',
              counterText: '',
            ),
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: controlador.ciudad,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.next,
            autofillHints: const [AutofillHints.addressCity],
            maxLength: 100,
            decoration: const InputDecoration(
              labelText: 'Ciudad',
              counterText: '',
            ),
            validator: (v) => _obligatorio(v, 'Escribe la ciudad'),
          ),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: TextFormField(
                  controller: controlador.estado,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.addressState],
                  maxLength: 100,
                  decoration: const InputDecoration(
                    labelText: 'Estado',
                    counterText: '',
                  ),
                  validator: (v) => _obligatorio(v, 'Escribe el estado'),
                ),
              ),
              const SizedBox(width: 12),
              SizedBox(
                width: 120,
                child: TextFormField(
                  controller: controlador.codigoPostal,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.postalCode],
                  maxLength: 10,
                  decoration: const InputDecoration(
                    labelText: 'C. P.',
                    counterText: '',
                  ),
                  validator: (v) => _obligatorio(v, 'Falta el C. P.'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: controlador.referencias,
            textInputAction: TextInputAction.done,
            maxLines: 2,
            decoration: const InputDecoration(
              labelText: 'Referencias (opcional)',
              hintText: 'Portón negro, casa azul…',
            ),
          ),
        ],
      ),
    );
  }
}

/// Hoja para agregar una dirección a la cuenta, o para editar [editar]; devuelve lo escrito.
Future<NuevaDireccion?> pedirDireccion(
  BuildContext context, {
  Direccion? editar,
}) => showModalBottomSheet<NuevaDireccion>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (_) => _HojaDireccion(editar: editar),
);

class _HojaDireccion extends StatefulWidget {
  const _HojaDireccion({this.editar});

  final Direccion? editar;

  @override
  State<_HojaDireccion> createState() => _HojaDireccionState();
}

class _HojaDireccionState extends State<_HojaDireccion> {
  late final _controlador = widget.editar == null
      ? DireccionControlador()
      : DireccionControlador.desde(widget.editar!);

  @override
  void dispose() {
    _controlador.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    final edita = widget.editar != null;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        0,
        20,
        20 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Semantics(
              header: true,
              child: Text(
                edita ? 'Editar dirección' : 'Nueva dirección',
                style: tema.headlineSmall,
              ),
            ),
            const SizedBox(height: 16),
            CamposDireccion(controlador: _controlador, conAlias: true),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () {
                final direccion = _controlador.validar();
                if (direccion != null) Navigator.pop(context, direccion);
              },
              child: const Text('Guardar dirección'),
            ),
          ],
        ),
      ),
    );
  }
}
