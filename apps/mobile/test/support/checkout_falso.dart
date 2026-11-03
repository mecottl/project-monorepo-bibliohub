import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/carrito/carrito.dart';
import 'package:bibliohub/domain/pedidos/checkout.dart';
import 'package:bibliohub/domain/pedidos/checkout_service.dart';
import 'package:bibliohub/domain/pedidos/pasarela_pago.dart';
import 'package:dio/dio.dart';

const totalesBase = TotalesCheckout(
  subtotal: 330.94,
  descuentoPuntos: 0,
  costoEnvio: 0,
  total: 330.94,
  puntosGanados: 33,
);

const direccionPrueba = Direccion(
  id: 'd1',
  alias: 'Casa',
  calle: 'Calle 5 de Mayo 10',
  colonia: 'Centro',
  ciudad: 'Mérida',
  estado: 'Yucatán',
  codigoPostal: '97000',
  esPrincipal: true,
);

const tarjetaPrueba = TarjetaGuardada(
  id: 'pm_1',
  marca: 'visa',
  ultimos4: '4242',
  expMes: 12,
  expAnio: 2034,
  predeterminada: true,
);

/// API del checkout en memoria: calcula totales con un envío fijo y un punto = un peso.
class CheckoutApiFalsa extends CheckoutApi {
  CheckoutApiFalsa({
    this.direccionesLista = const [],
    this.tarjetasLista = const [],
    this.saldo = 0,
    this.fallaAlConfirmar = 0,
    this.errorTotales,
  }) : super(Dio());

  final List<Direccion> direccionesLista;
  final List<TarjetaGuardada> tarjetasLista;
  final int saldo;

  /// Cuántas veces seguidas falla `confirmarPago` antes de funcionar.
  int fallaAlConfirmar;
  final String? errorTotales;

  final llamadas = <String>[];
  Map<String, Object?>? ultimoIniciar;
  Map<String, Object?>? ultimoInvitado;

  @override
  Future<List<Direccion>> direcciones() async => direccionesLista;

  @override
  Future<List<TarjetaGuardada>> tarjetas() async => tarjetasLista;

  @override
  Future<int> puntosSaldo() async => saldo;

  @override
  Future<Direccion> crearDireccion(NuevaDireccion direccion) async {
    llamadas.add('crearDireccion');
    return Direccion(
      id: 'd-nueva',
      alias: 'Casa',
      calle: direccion.calle,
      ciudad: direccion.ciudad,
      estado: direccion.estado,
      codigoPostal: direccion.codigoPostal,
      esPrincipal: true,
    );
  }

  @override
  Future<void> actualizarDireccion(
    String id, {
    NuevaDireccion? datos,
    bool? principal,
  }) async {
    llamadas.add('actualizarDireccion $id ${datos?.calle} $principal');
  }

  @override
  Future<void> eliminarDireccion(String id) async {
    llamadas.add('eliminarDireccion $id');
  }

  TotalesCheckout _calcular(TipoEntrega entrega, int puntos) {
    final envio = entrega == TipoEntrega.envioADomicilio ? 80.0 : 0.0;
    return TotalesCheckout(
      subtotal: 330.94,
      descuentoPuntos: puntos.toDouble(),
      costoEnvio: envio,
      total: 330.94 - puntos + envio,
      puntosGanados: 33,
    );
  }

  @override
  Future<TotalesCheckout> totales(TipoEntrega entrega, int puntos) async {
    llamadas.add('totales $puntos');
    if (errorTotales != null && puntos > 0) throw ApiException(errorTotales!);
    return _calcular(entrega, puntos);
  }

  @override
  Future<CobroIniciado> iniciar({
    required TipoEntrega entrega,
    String? direccionId,
    int puntos = 0,
    String? metodoPagoId,
    bool guardarTarjeta = false,
  }) async {
    llamadas.add('iniciar');
    ultimoIniciar = {
      'entrega': entrega,
      'direccionId': direccionId,
      'puntos': puntos,
      'metodoPagoId': metodoPagoId,
      'guardarTarjeta': guardarTarjeta,
    };
    return CobroIniciado(
      clientSecret: 'pi_123_secret_abc',
      totales: _calcular(entrega, puntos),
    );
  }

  @override
  Future<CobroIniciado> iniciarInvitado({
    required TipoEntrega entrega,
    required List<ItemCarrito> items,
    NuevaDireccion? direccion,
    String? telefono,
    String? email,
  }) async {
    llamadas.add('iniciarInvitado');
    ultimoInvitado = {
      'entrega': entrega,
      'items': items.length,
      'direccion': direccion?.calle,
      'telefono': telefono,
      'email': email,
    };
    return CobroIniciado(
      clientSecret: 'pi_999_secret_xyz',
      totales: _calcular(entrega, 0),
    );
  }

  @override
  Future<String?> confirmarPago(
    String paymentIntentId, {
    required bool invitado,
  }) async {
    llamadas.add(
      'confirmarPago $paymentIntentId ${invitado ? 'invitado' : 'cliente'}',
    );
    if (fallaAlConfirmar > 0) {
      fallaAlConfirmar--;
      throw const ApiException('sin conexión');
    }
    return 'abcdef12-0000-0000-0000-000000000000';
  }
}

/// Pasarela que devuelve el resultado indicado y recuerda cómo la llamaron.
class PasarelaFalsa implements PasarelaPago {
  PasarelaFalsa([this.resultado = const PagoExitoso()]);

  ResultadoPago resultado;
  final llamadas = <String>[];

  @override
  Future<ResultadoPago> pagarConTarjetaNueva(
    String clientSecret, {
    required String etiquetaBoton,
  }) async {
    llamadas.add('nueva $clientSecret $etiquetaBoton');
    return resultado;
  }

  @override
  Future<ResultadoPago> guardarTarjeta(String setupClientSecret) async {
    llamadas.add('guardar $setupClientSecret');
    return resultado;
  }

  @override
  Future<ResultadoPago> pagarConTarjetaGuardada(
    String clientSecret,
    String metodoPagoId,
  ) async {
    llamadas.add('guardada $clientSecret $metodoPagoId');
    return resultado;
  }
}
