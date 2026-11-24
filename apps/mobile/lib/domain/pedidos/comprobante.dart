import '../../core/format/fecha.dart';
import '../../core/format/moneda.dart';
import 'pedido.dart';

/// Comprobante de una compra en texto plano, listo para compartir (WhatsApp, correo, notas…).
String comprobanteTexto(Pedido p) {
  final b = StringBuffer()
    ..writeln('BiblioHub · Comprobante de compra')
    ..writeln('Folio: ${p.numeroOrden}')
    ..writeln('Fecha: ${formatoFechaHora(p.fecha)}')
    ..writeln(
      'Entrega: ${p.esTienda ? 'Compra en tienda' : p.tipoEntrega.texto}',
    )
    ..writeln(
      'Pago: ${[etiquetaEstadoPago(p.estadoPago), if (p.medioPago != null) etiquetaMedioPago(p.medioPago)].join(' · ')}',
    )
    ..writeln()
    ..writeln('Libros:');
  for (final l in p.lineas) {
    b.writeln(
      '• ${l.titulo} — ${l.cantidad} × ${formatoMoneda(l.precioUnitario)} = ${formatoMoneda(l.subtotal)}',
    );
  }
  final t = p.totales;
  b
    ..writeln()
    ..writeln('Subtotal: ${formatoMoneda(t.subtotal)}');
  if (t.costoEnvio > 0) b.writeln('Envío: ${formatoMoneda(t.costoEnvio)}');
  if (t.descuentoPuntos > 0) {
    b.writeln('Descuento por puntos: -${formatoMoneda(t.descuentoPuntos)}');
  }
  b.writeln('Total: ${formatoMoneda(t.total)}');
  if (t.puntosGanados > 0) b.writeln('Puntos ganados: ${t.puntosGanados}');
  return b.toString().trimRight();
}
