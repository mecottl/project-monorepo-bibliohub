import 'package:bibliohub/core/http/api_exception.dart';
import 'package:bibliohub/domain/cuenta/cuenta.dart';
import 'package:bibliohub/domain/cuenta/cuenta_service.dart';
import 'package:dio/dio.dart';

final perfilPrueba = Perfil(
  id: 'c1',
  nombre: 'María López',
  telefono: '5500000088',
  email: 'maria@ejemplo.com',
  puntosSaldo: 33,
  fechaRegistro: DateTime(2026, 11, 1),
);

final resumenPrueba = ResumenPuntos(
  saldo: 33,
  pesosPorPunto: 10,
  pesosPorPuntoCanjeado: 1,
  movimientos: [
    MovimientoPuntos(
      id: '1',
      tipo: 'ganado',
      puntos: 31,
      canal: 'online',
      fecha: DateTime(2026, 11, 3, 9, 10),
    ),
    MovimientoPuntos(
      id: '2',
      tipo: 'canjeado',
      puntos: 20,
      canal: 'online',
      concepto: 'Canje en pedido en línea',
      fecha: DateTime(2026, 11, 3, 9, 10),
    ),
  ],
);

/// API de cuenta en memoria que recuerda lo que se le pidió.
class CuentaApiFalsa extends CuentaApi {
  CuentaApiFalsa({this.passwordIncorrecta = false}) : super(Dio());

  final bool passwordIncorrecta;
  final llamadas = <String>[];
  Map<String, String?>? ultimoPerfil;

  @override
  Future<Perfil> perfil() async => perfilPrueba;

  @override
  Future<Perfil> actualizarPerfil({String? nombre, String? email}) async {
    llamadas.add('actualizarPerfil');
    ultimoPerfil = {'nombre': nombre, 'email': email};
    return perfilPrueba;
  }

  @override
  Future<ResumenPuntos> puntos() async => resumenPrueba;

  @override
  Future<String> cambiarPassword(String actual, String nueva) async {
    llamadas.add('cambiarPassword $actual $nueva');
    if (passwordIncorrecta) {
      throw const ApiException('La contraseña actual no es correcta');
    }
    return 'Contraseña actualizada.';
  }

  @override
  Future<void> establecerTarjetaPredeterminada(String metodoId) async =>
      llamadas.add('predeterminada $metodoId');

  @override
  Future<void> eliminarTarjeta(String metodoId) async =>
      llamadas.add('eliminarTarjeta $metodoId');

  @override
  Future<String> iniciarGuardadoTarjeta() async {
    llamadas.add('setup');
    return 'seti_1_secret_abc';
  }
}
