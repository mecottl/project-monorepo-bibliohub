/// `3/11/2026` → `03/11/2026`, en la hora local del teléfono.
String formatoFecha(DateTime fecha) {
  final f = fecha.toLocal();
  return '${f.day.toString().padLeft(2, '0')}/${f.month.toString().padLeft(2, '0')}/${f.year}';
}

/// `03/11/2026 09:10`.
String formatoFechaHora(DateTime fecha) {
  final f = fecha.toLocal();
  final hora =
      '${f.hour.toString().padLeft(2, '0')}:${f.minute.toString().padLeft(2, '0')}';
  return '${formatoFecha(fecha)} $hora';
}
