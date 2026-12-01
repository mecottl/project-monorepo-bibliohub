-- Parámetros por defecto de la tienda (idempotente: no pisa lo que un admin ya editó).
INSERT INTO configuracion (clave, valor, tipo_dato, descripcion) VALUES
  ('costo_envio_default', '80', 'numeric', 'Costo de envío a domicilio en MXN'),
  ('dias_devolucion', '15', 'integer', 'Días, desde la compra, en que se aceptan devoluciones'),
  ('envio_gratis_desde', '500', 'numeric', 'Monto mínimo para envío gratis'),
  ('nombre_tienda', 'Librería', 'text', 'Nombre visible de la tienda'),
  ('stock_minimo_default', '5', 'integer', 'Stock mínimo por defecto para libros nuevos'),
  ('tasa_puntos_acumulacion', '10', 'integer', 'Cada cuántos pesos MXN se gana 1 punto'),
  ('tasa_puntos_canje', '1', 'integer', 'Cuántos pesos descuenta 1 punto canjeado'),
  ('dias_expiracion_puntos', '0', 'integer', 'Días tras los que caducan los puntos no usados (0 = no caducan)'),
  ('dias_aviso_expiracion', '30', 'integer', 'Días de anticipación para avisar al cliente de puntos por vencer'),
  ('nivel_plata_desde', '3000', 'numeric', 'Compras de los últimos 12 meses (MXN) para nivel Plata'),
  ('nivel_oro_desde', '8000', 'numeric', 'Compras de los últimos 12 meses (MXN) para nivel Oro'),
  ('multiplicador_plata', '1.25', 'numeric', 'Multiplicador de puntos ganados del nivel Plata'),
  ('multiplicador_oro', '1.5', 'numeric', 'Multiplicador de puntos ganados del nivel Oro')
ON CONFLICT (clave) DO NOTHING;
