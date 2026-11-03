enum TipoEntrega {
  recogerEnTienda('recoger_en_tienda', 'Recoger en tienda'),
  envioADomicilio('envio_a_domicilio', 'Envío a domicilio');

  const TipoEntrega(this.valor, this.texto);

  /// Valor que espera la API.
  final String valor;
  final String texto;
}

class Direccion {
  const Direccion({
    required this.id,
    required this.alias,
    required this.calle,
    required this.ciudad,
    required this.estado,
    required this.codigoPostal,
    this.colonia,
    this.referencias,
    this.esPrincipal = false,
  });

  final String id;
  final String alias;
  final String calle;
  final String? colonia;
  final String ciudad;
  final String estado;
  final String codigoPostal;
  final String? referencias;
  final bool esPrincipal;

  /// "Calle 1, Colonia, Ciudad, Estado, CP 00000".
  String get resumen => [
    calle,
    if (colonia != null && colonia!.isNotEmpty) colonia!,
    ciudad,
    estado,
    'CP $codigoPostal',
  ].join(', ');

  factory Direccion.fromJson(Map<String, dynamic> json) => Direccion(
    id: json['id'] as String,
    alias: (json['alias'] as String?) ?? 'Casa',
    calle: json['calle'] as String,
    colonia: json['colonia'] as String?,
    ciudad: json['ciudad'] as String,
    estado: json['estado'] as String,
    codigoPostal: json['codigoPostal'] as String,
    referencias: json['referencias'] as String?,
    esPrincipal: json['esPrincipal'] == true,
  );
}

/// Dirección escrita en el formulario (de un cliente o de un invitado).
class NuevaDireccion {
  const NuevaDireccion({
    required this.calle,
    required this.ciudad,
    required this.estado,
    required this.codigoPostal,
    this.alias = '',
    this.colonia = '',
    this.referencias = '',
  });

  final String alias;
  final String calle;
  final String colonia;
  final String ciudad;
  final String estado;
  final String codigoPostal;
  final String referencias;

  /// Los campos opcionales vacíos no se envían (la API los valida como opcionales).
  Map<String, dynamic> aJson() => {
    if (alias.trim().isNotEmpty) 'alias': alias.trim(),
    'calle': calle.trim(),
    if (colonia.trim().isNotEmpty) 'colonia': colonia.trim(),
    'ciudad': ciudad.trim(),
    'estado': estado.trim(),
    'codigoPostal': codigoPostal.trim(),
    if (referencias.trim().isNotEmpty) 'referencias': referencias.trim(),
  };
}

/// Resultado del cálculo de totales (siempre lo calcula el servidor en SQL).
class TotalesCheckout {
  const TotalesCheckout({
    required this.subtotal,
    required this.descuentoPuntos,
    required this.costoEnvio,
    required this.total,
    required this.puntosGanados,
  });

  final double subtotal;
  final double descuentoPuntos;
  final double costoEnvio;
  final double total;
  final int puntosGanados;

  factory TotalesCheckout.fromJson(Map<String, dynamic> json) =>
      TotalesCheckout(
        subtotal: (json['subtotal'] as num).toDouble(),
        descuentoPuntos: (json['descuentoPuntos'] as num).toDouble(),
        costoEnvio: (json['costoEnvio'] as num).toDouble(),
        total: (json['total'] as num).toDouble(),
        puntosGanados: (json['puntosGanados'] as num).toInt(),
      );
}

/// Cobro creado en el servidor: el `clientSecret` lo paga la app con Stripe.
class CobroIniciado {
  const CobroIniciado({required this.clientSecret, required this.totales});

  final String clientSecret;
  final TotalesCheckout totales;

  /// `pi_123_secret_abc` → `pi_123`: lo que pide la API para confirmar el pago.
  String get paymentIntentId => clientSecret.split('_secret_').first;

  factory CobroIniciado.fromJson(Map<String, dynamic> json) => CobroIniciado(
    clientSecret: json['clientSecret'] as String,
    totales: TotalesCheckout.fromJson(json['totales'] as Map<String, dynamic>),
  );
}

class TarjetaGuardada {
  const TarjetaGuardada({
    required this.id,
    required this.marca,
    required this.ultimos4,
    required this.expMes,
    required this.expAnio,
    required this.predeterminada,
  });

  final String id;
  final String marca;
  final String ultimos4;
  final int expMes;
  final int expAnio;
  final bool predeterminada;

  String get etiqueta {
    final nombre = marca.isEmpty
        ? 'Tarjeta'
        : '${marca[0].toUpperCase()}${marca.substring(1)}';
    return '$nombre •••• $ultimos4';
  }

  String get vence =>
      '${expMes.toString().padLeft(2, '0')}/${(expAnio % 100).toString().padLeft(2, '0')}';

  factory TarjetaGuardada.fromJson(Map<String, dynamic> json) =>
      TarjetaGuardada(
        id: json['id'] as String,
        marca: (json['marca'] as String?) ?? '',
        ultimos4: json['ultimos4'] as String,
        expMes: (json['expMes'] as num).toInt(),
        expAnio: (json['expAnio'] as num).toInt(),
        predeterminada: json['predeterminada'] == true,
      );
}

/// Número de orden que ve el cliente: los primeros 8 caracteres del id del pedido.
String numeroDeOrden(String pedidoId) =>
    pedidoId.replaceAll('-', '').substring(0, 8).toUpperCase();
