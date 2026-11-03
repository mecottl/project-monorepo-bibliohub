import 'package:intl/intl.dart';

final _formato = NumberFormat.currency(locale: 'es_MX', symbol: r'$');

/// `1234.5` → `$1,234.50`.
String formatoMoneda(num valor) => _formato.format(valor);
