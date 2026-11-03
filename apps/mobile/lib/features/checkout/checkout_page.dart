import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/sesion_provider.dart';
import '../../core/format/moneda.dart';
import '../../core/http/api_exception.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/carrito/carrito.dart';
import '../../domain/carrito/carrito_provider.dart';
import '../../domain/pedidos/checkout.dart';
import '../../domain/pedidos/checkout_service.dart';
import '../../domain/pedidos/pasarela_pago.dart';
import '../../widgets/direccion_form.dart';
import '../../widgets/error_reintento.dart';
import '../../widgets/mensaje_error.dart';
import '../../widgets/resumen_totales.dart';
import 'opcion_seleccionable.dart';

/// Compra en línea por pasos, con avance y retroceso:
/// * cliente con sesión: Entrega → Puntos → Pago;
/// * invitado (sin cuenta): Datos y entrega → Pago.
///
/// Los totales siempre los calcula el servidor; la app solo los muestra.
class CheckoutPage extends ConsumerStatefulWidget {
  const CheckoutPage({super.key});

  @override
  ConsumerState<CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends ConsumerState<CheckoutPage> {
  int _paso = 0;
  bool _comoInvitado = false;

  TipoEntrega _entrega = TipoEntrega.recogerEnTienda;
  String? _direccionId;

  // Cliente
  final _puntosCtrl = TextEditingController();
  int _puntos = 0;
  TotalesCheckout? _totales;
  bool _cargandoTotales = false;
  String? _errorTotales;
  String? _tarjetaId;
  bool _usarOtraTarjeta = false;
  bool _guardarTarjeta = false;

  // Invitado
  final _telefono = TextEditingController();
  final _correo = TextEditingController();
  final _formContacto = GlobalKey<FormState>();
  final _direccionInvitado = DireccionControlador();
  CobroIniciado? _cobroInvitado;

  bool _trabajando = false;
  String? _error;

  /// Pago ya cobrado cuyo pedido aún no se confirmó en el servidor (fallo de red):
  /// no se vuelve a cobrar, solo se reintenta la confirmación.
  String? _pagoPorConfirmar;

  @override
  void dispose() {
    _puntosCtrl.dispose();
    _telefono.dispose();
    _correo.dispose();
    _direccionInvitado.dispose();
    super.dispose();
  }

  bool get _esCliente => ref.read(sesionProvider);

  List<String> get _pasos => _esCliente
      ? const ['Entrega', 'Puntos', 'Pago']
      : const ['Datos y entrega', 'Pago'];

  void _salir() {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go('/carrito');
    }
  }

  void _atras() {
    if (_trabajando) return;
    if (_paso == 0) return _salir();
    setState(() {
      _paso--;
      _error = null;
      if (!_esCliente) _cobroInvitado = null;
    });
  }

  // --- Cliente ---

  Future<void> _cargarTotales() async {
    setState(() {
      _cargandoTotales = true;
      _errorTotales = null;
    });
    try {
      final totales = await ref
          .read(checkoutApiProvider)
          .totales(_entrega, _puntos);
      if (!mounted) return;
      setState(() => _totales = totales);
    } catch (e) {
      if (!mounted) return;
      setState(() => _errorTotales = ApiException.desde(e).message);
    } finally {
      if (mounted) setState(() => _cargandoTotales = false);
    }
  }

  Future<void> _aplicarPuntos() async {
    final texto = _puntosCtrl.text.trim();
    final puntos = texto.isEmpty ? 0 : int.tryParse(texto);
    if (puntos == null || puntos < 0) {
      setState(() => _errorTotales = 'Escribe un número de puntos válido');
      return;
    }
    final anterior = _puntos;
    _puntos = puntos;
    await _cargarTotales();
    // Si el servidor rechazó los puntos, se vuelve a lo que ya estaba aplicado.
    if (_errorTotales != null && mounted) {
      _puntos = anterior;
      _puntosCtrl.text = anterior == 0 ? '' : '$anterior';
    }
  }

  Future<void> _agregarDireccion() async {
    final nueva = await pedirDireccion(context);
    if (nueva == null || !mounted) return;
    try {
      final guardada = await ref
          .read(checkoutApiProvider)
          .crearDireccion(nueva);
      ref.invalidate(direccionesProvider);
      if (mounted) setState(() => _direccionId = guardada.id);
    } catch (e) {
      if (mounted) setState(() => _error = ApiException.desde(e).message);
    }
  }

  bool get _puedeContinuar {
    if (_trabajando) return false;
    if (_paso == 0 && _esCliente) {
      return _entrega == TipoEntrega.recogerEnTienda || _direccionId != null;
    }
    return true;
  }

  Future<void> _continuar() async {
    setState(() => _error = null);
    if (_esCliente) {
      if (_paso == 0) {
        setState(() => _paso = 1);
        await _cargarTotales();
      } else if (_paso == 1) {
        if (_errorTotales != null) return;
        setState(() => _paso = 2);
      } else {
        await _pagar();
      }
    } else {
      if (_paso == 0) {
        await _continuarComoInvitado();
      } else {
        await _pagar();
      }
    }
  }

  // --- Invitado ---

  Future<void> _continuarComoInvitado() async {
    if (!(_formContacto.currentState?.validate() ?? false)) return;
    NuevaDireccion? direccion;
    if (_entrega == TipoEntrega.envioADomicilio) {
      direccion = _direccionInvitado.validar();
      if (direccion == null) return;
    }
    final items = ref.read(carritoProvider).value?.items ?? const [];
    setState(() => _trabajando = true);
    try {
      final cobro = await ref
          .read(checkoutApiProvider)
          .iniciarInvitado(
            entrega: _entrega,
            items: items,
            direccion: direccion,
            telefono: _telefono.text.trim(),
            email: _correo.text.trim(),
          );
      if (!mounted) return;
      setState(() {
        _cobroInvitado = cobro;
        _paso = 1;
      });
    } catch (e) {
      if (mounted) setState(() => _error = ApiException.desde(e).message);
    } finally {
      if (mounted) setState(() => _trabajando = false);
    }
  }

  // --- Pago ---

  Future<void> _pagar() async {
    final api = ref.read(checkoutApiProvider);
    final esCliente = _esCliente;
    setState(() {
      _trabajando = true;
      _error = null;
    });
    try {
      var porConfirmar = _pagoPorConfirmar;
      if (porConfirmar == null) {
        final tarjetaId = esCliente && !_usarOtraTarjeta ? _tarjetaId : null;
        final cobro = esCliente
            ? await api.iniciar(
                entrega: _entrega,
                direccionId: _direccionId,
                puntos: _puntos,
                metodoPagoId: tarjetaId,
                guardarTarjeta: _guardarTarjeta,
              )
            : _cobroInvitado!;
        final pasarela = ref.read(pasarelaPagoProvider);
        final resultado = tarjetaId != null
            ? await pasarela.pagarConTarjetaGuardada(
                cobro.clientSecret,
                tarjetaId,
              )
            : await pasarela.pagarConTarjetaNueva(
                cobro.clientSecret,
                etiquetaBoton: 'Pagar ${formatoMoneda(cobro.totales.total)}',
              );
        switch (resultado) {
          case PagoCancelado():
            if (mounted) setState(() => _error = 'Cancelaste el pago.');
            return;
          case PagoFallido(:final mensaje):
            if (mounted) setState(() => _error = mensaje);
            return;
          case PagoExitoso():
            porConfirmar = cobro.paymentIntentId;
            _pagoPorConfirmar = porConfirmar;
        }
      }
      final pedidoId = await api.confirmarPago(
        porConfirmar,
        invitado: !esCliente,
      );
      if (!mounted) return;
      _pagoPorConfirmar = null;
      await _terminar(pedidoId, esCliente);
    } catch (e) {
      if (!mounted) return;
      final mensaje = ApiException.desde(e).message;
      setState(
        () => _error = _pagoPorConfirmar == null
            ? mensaje
            : 'Tu pago se realizó, pero no pudimos confirmar el pedido '
                  '($mensaje). No vuelvas a pagar: toca "Confirmar pedido".',
      );
    } finally {
      if (mounted) setState(() => _trabajando = false);
    }
  }

  Future<void> _terminar(String? pedidoId, bool esCliente) async {
    final router = GoRouter.of(context);
    final carrito = ref.read(carritoProvider.notifier);
    router.go(
      Uri(
        path: '/pedido-confirmado',
        queryParameters: {'id': ?pedidoId},
      ).toString(),
    );
    // El servidor ya consumió el carrito del cliente; el del invitado vive en el teléfono.
    if (esCliente) {
      ref.invalidate(carritoProvider);
    } else {
      await carrito.vaciar();
    }
  }

  // --- Interfaz ---

  @override
  Widget build(BuildContext context) {
    final haySesion = ref.watch(sesionProvider);
    final carrito = ref.watch(carritoProvider);
    final tema = Theme.of(context).textTheme;

    final Widget cuerpo;
    if (!haySesion && !_comoInvitado) {
      cuerpo = _ElegirModo(
        alInvitado: () => setState(() => _comoInvitado = true),
      );
    } else if (carrito.isLoading && !carrito.hasValue) {
      cuerpo = const Center(child: CircularProgressIndicator());
    } else if (carrito.hasError && !carrito.hasValue) {
      cuerpo = ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErrorReintento(
            mensaje: ApiException.desde(carrito.error!).message,
            alReintentar: () => ref.invalidate(carritoProvider),
          ),
        ],
      );
    } else if (carrito.value?.estaVacio ?? true) {
      cuerpo = _CarritoVacio(alVolver: () => context.go('/carrito'));
    } else {
      cuerpo = _Pasos(
        titulos: _pasos,
        actual: _paso,
        hijo: _contenidoDelPaso(carrito.value!),
        barra: _barraInferior(),
        error: _error,
      );
    }

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (_, _) => _atras(),
      child: Scaffold(
        appBar: AppBar(
          leading: BackButton(onPressed: _atras),
          title: Text('Finalizar compra', style: tema.titleLarge),
        ),
        body: cuerpo,
      ),
    );
  }

  Widget _contenidoDelPaso(Carrito carrito) {
    if (_esCliente) {
      return switch (_paso) {
        0 => _PasoEntregaCliente(
          entrega: _entrega,
          direccionId: _direccionId,
          alCambiarEntrega: (e) => setState(() {
            _entrega = e;
            _totales = null;
          }),
          alElegirDireccion: (id) => setState(() => _direccionId = id),
          alAgregarDireccion: _agregarDireccion,
        ),
        1 => _PasoPuntos(
          controlador: _puntosCtrl,
          totales: _totales,
          cargando: _cargandoTotales,
          error: _errorTotales,
          alAplicar: _aplicarPuntos,
        ),
        _ => _PasoPagoCliente(
          totales: _totales,
          tarjetaId: _tarjetaId,
          usarOtra: _usarOtraTarjeta,
          guardar: _guardarTarjeta,
          alElegirTarjeta: (id) => setState(() {
            _tarjetaId = id;
            _usarOtraTarjeta = false;
          }),
          alUsarOtra: () => setState(() => _usarOtraTarjeta = true),
          alGuardar: (v) => setState(() => _guardarTarjeta = v),
          confirmacionPendiente: _pagoPorConfirmar != null,
        ),
      };
    }
    return _paso == 0
        ? _PasoDatosInvitado(
            formContacto: _formContacto,
            telefono: _telefono,
            correo: _correo,
            entrega: _entrega,
            alCambiarEntrega: (e) => setState(() => _entrega = e),
            direccion: _direccionInvitado,
          )
        : _PasoPagoInvitado(
            totales: _cobroInvitado!.totales,
            confirmacionPendiente: _pagoPorConfirmar != null,
          );
  }

  Widget _barraInferior() {
    final esCliente = _esCliente;
    final ultimo = _paso == _pasos.length - 1;
    final pendiente = _pagoPorConfirmar != null;
    final total = esCliente ? _totales?.total : _cobroInvitado?.totales.total;
    final String texto;
    if (!ultimo) {
      texto = 'Continuar';
    } else if (pendiente) {
      texto = 'Confirmar pedido';
    } else {
      texto = total == null ? 'Pagar' : 'Pagar ${formatoMoneda(total)}';
    }
    return Row(
      children: [
        if (_paso > 0) ...[
          Expanded(
            child: OutlinedButton(
              onPressed: _trabajando || pendiente ? null : _atras,
              child: const Text('Atrás'),
            ),
          ),
          const SizedBox(width: 12),
        ],
        Expanded(
          flex: 2,
          child: FilledButton(
            onPressed:
                _puedeContinuar && !(ultimo && esCliente && _totales == null)
                ? _continuar
                : null,
            child: _trabajando
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(texto),
          ),
        ),
      ],
    );
  }
}

/// Marco de los pasos: indicador arriba, contenido desplazable y barra de acciones fija.
class _Pasos extends StatelessWidget {
  const _Pasos({
    required this.titulos,
    required this.actual,
    required this.hijo,
    required this.barra,
    this.error,
  });

  final List<String> titulos;
  final int actual;
  final Widget hijo;
  final Widget barra;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final tema = Theme.of(context).textTheme;
    return Column(
      children: [
        Semantics(
          container: true,
          label: 'Paso ${actual + 1} de ${titulos.length}: ${titulos[actual]}',
          excludeSemantics: true,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Row(
              children: [
                for (var i = 0; i < titulos.length; i++) ...[
                  if (i > 0)
                    Expanded(
                      child: Divider(
                        color: i <= actual ? c.cafeMedio : c.beige,
                        thickness: 2,
                        height: 2,
                      ),
                    ),
                  _Marca(numero: i + 1, hecho: i < actual, activo: i == actual),
                ],
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Semantics(
              header: true,
              child: Text(titulos[actual], style: tema.headlineSmall),
            ),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
            children: [if (error != null) MensajeError(error!), hijo],
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          decoration: BoxDecoration(
            color: c.superficie,
            border: Border(top: BorderSide(color: c.beige)),
          ),
          child: SafeArea(top: false, child: barra),
        ),
      ],
    );
  }
}

class _Marca extends StatelessWidget {
  const _Marca({
    required this.numero,
    required this.hecho,
    required this.activo,
  });

  final int numero;
  final bool hecho;
  final bool activo;

  @override
  Widget build(BuildContext context) {
    final c = context.colores;
    final lleno = hecho || activo;
    return Container(
      width: 28,
      height: 28,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: lleno ? c.cafeMedio : c.superficie,
        border: Border.all(color: lleno ? c.cafeMedio : c.beige, width: 2),
      ),
      child: hecho
          ? Icon(Icons.check, size: 16, color: c.superficie)
          : Text(
              '$numero',
              style: Theme.of(context).textTheme.labelMedium?.copyWith(
                color: lleno ? c.superficie : c.grisOscuro,
                fontWeight: FontWeight.w700,
              ),
            ),
    );
  }
}

// --- Pantallas previas al pago ---

class _ElegirModo extends StatelessWidget {
  const _ElegirModo({required this.alInvitado});

  final VoidCallback alInvitado;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    final c = context.colores;
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Semantics(
          header: true,
          child: Text('¿Cómo quieres comprar?', style: tema.headlineSmall),
        ),
        const SizedBox(height: 8),
        Text(
          'Con tu cuenta acumulas puntos, guardas direcciones y tarjetas.',
          style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
        ),
        const SizedBox(height: 24),
        FilledButton(
          onPressed: () => context.push('/login?volver=/checkout'),
          child: const Text('Iniciar sesión'),
        ),
        const SizedBox(height: 12),
        OutlinedButton(
          onPressed: () => context.push('/registro'),
          child: const Text('Crear una cuenta'),
        ),
        const SizedBox(height: 12),
        TextButton(
          onPressed: alInvitado,
          style: TextButton.styleFrom(minimumSize: const Size.fromHeight(48)),
          child: const Text('Continuar como invitado'),
        ),
      ],
    );
  }
}

class _CarritoVacio extends StatelessWidget {
  const _CarritoVacio({required this.alVolver});

  final VoidCallback alVolver;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            'Tu carrito está vacío.',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: alVolver,
            child: const Text('Ir al carrito'),
          ),
        ],
      ),
    ),
  );
}

class _SelectorEntrega extends StatelessWidget {
  const _SelectorEntrega({required this.entrega, required this.alCambiar});

  final TipoEntrega entrega;
  final ValueChanged<TipoEntrega> alCambiar;

  @override
  Widget build(BuildContext context) {
    return SegmentedButton<TipoEntrega>(
      showSelectedIcon: false,
      segments: [
        for (final t in TipoEntrega.values)
          ButtonSegment(value: t, label: Text(t.texto)),
      ],
      selected: {entrega},
      onSelectionChanged: (s) => alCambiar(s.first),
    );
  }
}

class _PasoEntregaCliente extends ConsumerWidget {
  const _PasoEntregaCliente({
    required this.entrega,
    required this.direccionId,
    required this.alCambiarEntrega,
    required this.alElegirDireccion,
    required this.alAgregarDireccion,
  });

  final TipoEntrega entrega;
  final String? direccionId;
  final ValueChanged<TipoEntrega> alCambiarEntrega;
  final ValueChanged<String> alElegirDireccion;
  final VoidCallback alAgregarDireccion;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final direcciones = ref.watch(direccionesProvider);
    final c = context.colores;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _SelectorEntrega(entrega: entrega, alCambiar: alCambiarEntrega),
        const SizedBox(height: 16),
        if (entrega == TipoEntrega.recogerEnTienda)
          Text(
            'Recoges tu pedido en la tienda. Sin costo de envío.',
            style: Theme.of(
              context,
            ).textTheme.bodyMedium?.copyWith(color: c.grisOscuro),
          )
        else
          direcciones.when(
            loading: () => const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: CircularProgressIndicator()),
            ),
            error: (e, _) => ErrorReintento(
              mensaje: ApiException.desde(e).message,
              alReintentar: () => ref.invalidate(direccionesProvider),
            ),
            data: (lista) {
              // Preselecciona la principal para ahorrar un toque.
              if (direccionId == null && lista.isNotEmpty) {
                final inicial = lista.firstWhere(
                  (d) => d.esPrincipal,
                  orElse: () => lista.first,
                );
                WidgetsBinding.instance.addPostFrameCallback(
                  (_) => alElegirDireccion(inicial.id),
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final d in lista) ...[
                    OpcionSeleccionable(
                      seleccionada: d.id == direccionId,
                      titulo: d.alias,
                      subtitulo: d.resumen,
                      etiqueta: d.esPrincipal ? 'Principal' : null,
                      icono: Icons.location_on_outlined,
                      alPulsar: () => alElegirDireccion(d.id),
                    ),
                    const SizedBox(height: 10),
                  ],
                  OutlinedButton.icon(
                    onPressed: alAgregarDireccion,
                    icon: const Icon(Icons.add),
                    label: const Text('Agregar una dirección'),
                  ),
                ],
              );
            },
          ),
      ],
    );
  }
}

class _PasoPuntos extends ConsumerWidget {
  const _PasoPuntos({
    required this.controlador,
    required this.totales,
    required this.cargando,
    required this.error,
    required this.alAplicar,
  });

  final TextEditingController controlador;
  final TotalesCheckout? totales;
  final bool cargando;
  final String? error;
  final VoidCallback alAplicar;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saldo = ref.watch(puntosSaldoProvider);
    final tema = Theme.of(context).textTheme;
    final c = context.colores;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        saldo.when(
          loading: () => const LinearProgressIndicator(),
          error: (e, _) => ErrorReintento(
            mensaje: ApiException.desde(e).message,
            alReintentar: () => ref.invalidate(puntosSaldoProvider),
          ),
          data: (puntos) => puntos == 0
              ? Text(
                  'Aún no tienes puntos. Los ganas con tus compras.',
                  style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Tienes $puntos puntos disponibles. Cada punto descuenta de tu compra.',
                      style: tema.bodyMedium,
                    ),
                    const SizedBox(height: 12),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: TextField(
                            controller: controlador,
                            keyboardType: TextInputType.number,
                            textInputAction: TextInputAction.done,
                            onSubmitted: (_) => alAplicar(),
                            decoration: InputDecoration(
                              labelText: 'Puntos a usar',
                              helperText: 'Déjalo vacío para no usar puntos',
                              suffix: TextButton(
                                onPressed: () => controlador.text = '$puntos',
                                child: const Text('Todos'),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: FilledButton.tonal(
                            onPressed: cargando ? null : alAplicar,
                            style: FilledButton.styleFrom(
                              minimumSize: const Size(0, 48),
                            ),
                            child: const Text('Aplicar'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
        ),
        const SizedBox(height: 16),
        if (error != null) MensajeError(error!),
        if (cargando)
          const Center(child: CircularProgressIndicator())
        else if (totales != null)
          ResumenTotales(totales: totales!),
      ],
    );
  }
}

class _PasoPagoCliente extends ConsumerWidget {
  const _PasoPagoCliente({
    required this.totales,
    required this.tarjetaId,
    required this.usarOtra,
    required this.guardar,
    required this.alElegirTarjeta,
    required this.alUsarOtra,
    required this.alGuardar,
    required this.confirmacionPendiente,
  });

  final TotalesCheckout? totales;
  final String? tarjetaId;
  final bool usarOtra;
  final bool guardar;
  final ValueChanged<String> alElegirTarjeta;
  final VoidCallback alUsarOtra;
  final ValueChanged<bool> alGuardar;
  final bool confirmacionPendiente;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tarjetas = ref.watch(tarjetasProvider);
    final tema = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (totales != null) ResumenTotales(totales: totales!),
        const SizedBox(height: 20),
        if (!confirmacionPendiente) ...[
          Semantics(
            header: true,
            child: Text('Método de pago', style: tema.titleMedium),
          ),
          const SizedBox(height: 10),
          tarjetas.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            // Sin poder leer las tarjetas guardadas se ofrece pagar con tarjeta nueva.
            error: (_, _) => const _TarjetaNueva(),
            data: (lista) {
              if (lista.isEmpty) {
                return _TarjetaNueva(guardar: guardar, alGuardar: alGuardar);
              }
              // La predeterminada (o la primera) queda elegida de entrada.
              final elegida =
                  tarjetaId ??
                  lista
                      .firstWhere(
                        (t) => t.predeterminada,
                        orElse: () => lista.first,
                      )
                      .id;
              if (tarjetaId == null && !usarOtra) {
                WidgetsBinding.instance.addPostFrameCallback(
                  (_) => alElegirTarjeta(elegida),
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final t in lista) ...[
                    OpcionSeleccionable(
                      seleccionada: !usarOtra && t.id == elegida,
                      titulo: t.etiqueta,
                      subtitulo: 'Vence ${t.vence}',
                      etiqueta: t.predeterminada ? 'Predeterminada' : null,
                      icono: Icons.credit_card,
                      alPulsar: () => alElegirTarjeta(t.id),
                    ),
                    const SizedBox(height: 10),
                  ],
                  OpcionSeleccionable(
                    seleccionada: usarOtra,
                    titulo: 'Usar otra tarjeta',
                    icono: Icons.add_card,
                    alPulsar: alUsarOtra,
                  ),
                  if (usarOtra)
                    _TarjetaNueva(guardar: guardar, alGuardar: alGuardar),
                ],
              );
            },
          ),
        ],
      ],
    );
  }
}

/// Aviso de tarjeta nueva (se escribe en la hoja segura de Stripe) y, para clientes,
/// la opción de guardarla.
class _TarjetaNueva extends StatelessWidget {
  const _TarjetaNueva({this.guardar, this.alGuardar});

  final bool? guardar;
  final ValueChanged<bool>? alGuardar;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Text(
            'Escribirás los datos de tu tarjeta en la hoja segura de Stripe al pagar.',
            style: tema.bodyMedium?.copyWith(color: context.colores.grisOscuro),
          ),
        ),
        if (alGuardar != null)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            value: guardar ?? false,
            onChanged: (v) => alGuardar!(v ?? false),
            title: const Text('Guardar esta tarjeta para mis próximas compras'),
          ),
      ],
    );
  }
}

class _PasoDatosInvitado extends StatelessWidget {
  const _PasoDatosInvitado({
    required this.formContacto,
    required this.telefono,
    required this.correo,
    required this.entrega,
    required this.alCambiarEntrega,
    required this.direccion,
  });

  final GlobalKey<FormState> formContacto;
  final TextEditingController telefono;
  final TextEditingController correo;
  final TipoEntrega entrega;
  final ValueChanged<TipoEntrega> alCambiarEntrega;
  final DireccionControlador direccion;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    final c = context.colores;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'No necesitas cuenta. Déjanos un teléfono o correo si quieres que te '
          'contactemos por tu pedido (opcional).',
          style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
        ),
        const SizedBox(height: 16),
        Form(
          key: formContacto,
          child: Column(
            children: [
              TextFormField(
                controller: telefono,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                maxLength: 10,
                decoration: const InputDecoration(
                  labelText: 'Teléfono (opcional)',
                  helperText: '10 dígitos',
                  counterText: '',
                ),
                validator: (v) =>
                    (v == null ||
                        v.isEmpty ||
                        RegExp(r'^[0-9]{10}$').hasMatch(v))
                    ? null
                    : 'El teléfono debe contener solo dígitos (10)',
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: correo,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.done,
                decoration: const InputDecoration(
                  labelText: 'Correo (opcional)',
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
            ],
          ),
        ),
        const SizedBox(height: 24),
        Semantics(
          header: true,
          child: Text('Entrega', style: tema.titleMedium),
        ),
        const SizedBox(height: 10),
        _SelectorEntrega(entrega: entrega, alCambiar: alCambiarEntrega),
        const SizedBox(height: 16),
        if (entrega == TipoEntrega.envioADomicilio)
          CamposDireccion(controlador: direccion)
        else
          Text(
            'Recoges tu pedido en la tienda. Sin costo de envío.',
            style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
          ),
      ],
    );
  }
}

class _PasoPagoInvitado extends StatelessWidget {
  const _PasoPagoInvitado({
    required this.totales,
    required this.confirmacionPendiente,
  });

  final TotalesCheckout totales;
  final bool confirmacionPendiente;

  @override
  Widget build(BuildContext context) {
    final tema = Theme.of(context).textTheme;
    final c = context.colores;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ResumenTotales(totales: totales),
        if (!confirmacionPendiente) ...[
          const SizedBox(height: 20),
          Text(
            'Pagarás con tarjeta en la hoja segura de Stripe. Como invitado no se '
            'guardan tarjetas ni se usan puntos.',
            style: tema.bodyMedium?.copyWith(color: c.grisOscuro),
          ),
        ],
      ],
    );
  }
}
