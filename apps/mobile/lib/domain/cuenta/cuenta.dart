/// Datos del cliente que ve en "Mi cuenta".
class Perfil {
  const Perfil({
    required this.id,
    required this.telefono,
    required this.puntosSaldo,
    this.nombre,
    this.email,
    this.fechaRegistro,
  });

  final String id;
  final String? nombre;
  final String telefono;
  final String? email;
  final int puntosSaldo;
  final DateTime? fechaRegistro;

  /// Nombre para saludar: el nombre o, si no lo dio, el teléfono.
  String get nombreVisible =>
      (nombre != null && nombre!.trim().isNotEmpty) ? nombre! : telefono;

  factory Perfil.fromJson(Map<String, dynamic> json) => Perfil(
    id: json['id'] as String,
    nombre: json['nombre'] as String?,
    telefono: json['telefono'] as String,
    email: json['email'] as String?,
    puntosSaldo: (json['puntosSaldo'] as num).toInt(),
    fechaRegistro: json['fechaRegistro'] == null
        ? null
        : DateTime.tryParse(json['fechaRegistro'] as String),
  );
}

class MovimientoPuntos {
  const MovimientoPuntos({
    required this.id,
    required this.tipo,
    required this.puntos,
    required this.canal,
    required this.fecha,
    this.concepto,
  });

  final String id;

  /// `ganado` o `canjeado`.
  final String tipo;
  final int puntos;
  final String canal;
  final String? concepto;
  final DateTime fecha;

  bool get esGanado => tipo == 'ganado';

  /// Con signo, para mostrar: `+31` o `−20`.
  String get puntosConSigno =>
      esGanado ? '+${puntos.abs()}' : '−${puntos.abs()}';

  /// Descripción corta: el concepto del servidor o, si no hay, el tipo y canal.
  String get descripcion {
    if (concepto != null && concepto!.trim().isNotEmpty) return concepto!;
    final origen = switch (canal) {
      'online' => 'compra en línea',
      'pos' || 'tienda' => 'compra en tienda',
      _ => canal,
    };
    return esGanado
        ? 'Puntos ganados por $origen'
        : 'Puntos canjeados en $origen';
  }

  factory MovimientoPuntos.fromJson(Map<String, dynamic> json) =>
      MovimientoPuntos(
        id: '${json['id']}',
        tipo: json['tipo'] as String,
        puntos: (json['puntos'] as num).toInt(),
        canal: (json['canal'] as String?) ?? '',
        concepto: json['concepto'] as String?,
        fecha: DateTime.parse(json['fecha'] as String),
      );
}

class ResumenPuntos {
  const ResumenPuntos({
    required this.saldo,
    required this.pesosPorPunto,
    required this.pesosPorPuntoCanjeado,
    required this.movimientos,
  });

  final int saldo;

  /// Pesos que hay que gastar para ganar 1 punto.
  final double pesosPorPunto;

  /// Pesos que descuenta cada punto canjeado.
  final double pesosPorPuntoCanjeado;
  final List<MovimientoPuntos> movimientos;

  factory ResumenPuntos.fromJson(Map<String, dynamic> json) => ResumenPuntos(
    saldo: (json['saldo'] as num).toInt(),
    pesosPorPunto: (json['pesosPorPunto'] as num).toDouble(),
    pesosPorPuntoCanjeado: (json['pesosPorPuntoCanjeado'] as num).toDouble(),
    movimientos: [
      for (final m in json['movimientos'] as List)
        MovimientoPuntos.fromJson(m as Map<String, dynamic>),
    ],
  );
}
