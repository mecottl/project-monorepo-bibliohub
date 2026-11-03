import '../catalogo/libro.dart';
import 'checkout.dart';

/// Estado de un pedido en línea. Una compra en tienda es siempre `entregado` (o `cancelado`).
enum EstadoPedido {
  recibido('recibido', 'Recibido'),
  enPreparacion('en_preparacion', 'En preparación'),
  listo('listo', 'Listo'),
  enviado('enviado', 'Enviado'),
  entregado('entregado', 'Entregado'),
  cancelado('cancelado', 'Cancelado');

  const EstadoPedido(this.valor, this.texto);

  final String valor;
  final String texto;

  static EstadoPedido desde(String? valor) => EstadoPedido.values.firstWhere(
    (e) => e.valor == valor,
    orElse: () => EstadoPedido.recibido,
  );
}

/// De dónde viene el registro: pedido en línea o compra en la tienda física.
enum OrigenPedido { online, tienda }

class LineaPedido {
  const LineaPedido({
    required this.libroId,
    required this.titulo,
    required this.cantidad,
    required this.precioUnitario,
    required this.subtotal,
    this.imagenUrl,
  });

  final String libroId;
  final String titulo;
  final int cantidad;
  final double precioUnitario;
  final double subtotal;
  final String? imagenUrl;

  factory LineaPedido.fromJson(Map<String, dynamic> json) {
    final libro = json['libro'] as Map<String, dynamic>;
    return LineaPedido(
      libroId: json['libroId'] as String,
      titulo: libro['titulo'] as String,
      cantidad: (json['cantidad'] as num).toInt(),
      precioUnitario: double.parse('${json['precioUnitario']}'),
      subtotal: double.parse('${json['subtotalLinea']}'),
      imagenUrl: urlImagenLocal(libro['imagenUrl'] as String?),
    );
  }
}

/// Pedido en línea o compra en tienda, con la misma forma (como en la web).
class Pedido {
  const Pedido({
    required this.id,
    required this.origen,
    required this.fecha,
    required this.estado,
    required this.tipoEntrega,
    required this.totales,
    required this.estadoPago,
    required this.lineas,
    this.direccion,
    this.medioPago,
  });

  final String id;
  final OrigenPedido origen;
  final DateTime fecha;
  final EstadoPedido estado;
  final TipoEntrega tipoEntrega;
  final TotalesCheckout totales;

  /// `pendiente`, `pagado`, `fallido` o `reembolsado`.
  final String estadoPago;
  final List<LineaPedido> lineas;
  final Direccion? direccion;

  /// Solo compras en tienda (`efectivo`, `tarjeta`…).
  final String? medioPago;

  String get numeroOrden => numeroDeOrden(id);

  bool get esTienda => origen == OrigenPedido.tienda;

  /// Un pedido en línea que aún no se entrega ni se cancela.
  bool get activo =>
      !esTienda &&
      estado != EstadoPedido.entregado &&
      estado != EstadoPedido.cancelado;

  int get unidades => lineas.fold(0, (n, l) => n + l.cantidad);

  /// Etiqueta del estado ("Compra en tienda" / "Cancelada" para la tienda física).
  String get etiquetaEstado {
    if (esTienda) {
      return estado == EstadoPedido.cancelado
          ? 'Cancelada'
          : 'Compra en tienda';
    }
    return estado.texto;
  }

  factory Pedido.fromJson(
    Map<String, dynamic> json, {
    required OrigenPedido origen,
  }) {
    final direccion = json['direccion'];
    final tipo = TipoEntrega.values.firstWhere(
      (t) => t.valor == json['tipoEntrega'],
      orElse: () => TipoEntrega.recogerEnTienda,
    );
    return Pedido(
      id: json['id'] as String,
      origen: origen,
      fecha: DateTime.parse(json['fecha'] as String),
      estado: EstadoPedido.desde(json['estado'] as String?),
      tipoEntrega: tipo,
      totales: TotalesCheckout(
        subtotal: double.parse('${json['subtotal']}'),
        descuentoPuntos: double.parse('${json['descuentoPuntos'] ?? 0}'),
        costoEnvio: double.parse('${json['costoEnvio'] ?? 0}'),
        total: double.parse('${json['total']}'),
        puntosGanados: (json['puntosGanados'] as num?)?.toInt() ?? 0,
      ),
      estadoPago: (json['estadoPago'] as String?) ?? 'pagado',
      medioPago: json['medioPago'] as String?,
      direccion: direccion is Map<String, dynamic>
          ? Direccion.fromJson(direccion)
          : null,
      lineas: [
        for (final d in (json['detalles'] as List? ?? const []))
          LineaPedido.fromJson(d as Map<String, dynamic>),
      ],
    );
  }
}

/// Pasos del rastreo: recoger en tienda no pasa por "Enviado".
List<EstadoPedido> pasosRastreo(TipoEntrega tipo) =>
    tipo == TipoEntrega.envioADomicilio
    ? const [
        EstadoPedido.recibido,
        EstadoPedido.enPreparacion,
        EstadoPedido.listo,
        EstadoPedido.enviado,
        EstadoPedido.entregado,
      ]
    : const [
        EstadoPedido.recibido,
        EstadoPedido.enPreparacion,
        EstadoPedido.listo,
        EstadoPedido.entregado,
      ];

/// Texto del estado de pago para el cliente.
String etiquetaEstadoPago(String estadoPago) => switch (estadoPago) {
  'pagado' => 'Pagado',
  'pendiente' => 'Pago pendiente',
  'fallido' => 'Pago fallido',
  'reembolsado' => 'Reembolsado',
  _ => estadoPago,
};

/// Texto del medio de pago de una compra en tienda.
String etiquetaMedioPago(String? medio) => switch (medio) {
  'efectivo' => 'Efectivo',
  'tarjeta' => 'Tarjeta',
  null => '',
  _ => medio,
};
